"use client";

import { useMemo, useState } from "react";
import { asset } from "@/lib/asset";
import { categories as allCats, products as bundleProducts } from "@/lib/products";
import {
  ghDeleteFile,
  ghGetCatalog,
  ghGetFile,
  ghPutFile,
  ghPutCatalog,
  productImgPath,
  type CatalogJson,
  type RawProduct,
} from "@/lib/admin";
import type { Session } from "./types";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Product из бандла → сырая запись каталога (номера фото вместо путей). */
const toRaw = (p: import("@/lib/products").Product): RawProduct => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  category: p.category,
  price: p.price,
  sizes: [...p.sizes],
  images: p.images.map((u) => Number((u.match(/\/(\d+)\.jpg$/) || [])[1])),
  isNew: p.isNew,
  sku: p.sku,
  description: p.description,
});

const EMPTY: RawProduct = {
  id: "",
  slug: "",
  name: "",
  category: "HOODIES",
  price: 550,
  sizes: ["S", "M", "L", "XL"],
  images: [],
  isNew: true,
  sku: "",
  description: "",
};

interface Toast {
  text: string;
  url?: string;
  kind: "ok" | "err";
}

/** Управление товарами: список, форма, порядок, удаление/добавление через GitHub API. */
export default function ProductsAdmin({ session }: { session: Session }) {
  const [form, setForm] = useState<RawProduct | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [removed, setRemoved] = useState<number[]>([]); // номера фото, которые удалим
  const [files, setFiles] = useState<File[]>([]); // новые фото
  const [busy, setBusy] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const [q, setQ] = useState("");

  const canEdit = !!session.token;
  const list = useMemo(
    () =>
      bundleProducts
        .map(toRaw)
        .filter((p) => {
          const n = q.trim().toLowerCase();
          return !n || p.name.toLowerCase().includes(n) || p.slug.includes(n) || p.sku.toLowerCase().includes(n);
        }),
    [q]
  );

  const notify = (t: Toast) => {
    setToast(t);
    setTimeout(() => setToast(null), 12000);
  };

  const fail = (e: unknown) => notify({ kind: "err", text: e instanceof Error ? e.message : String(e) });

  /** Финальный шаг любой операции: записать каталог и сообщить результат. */
  const commitCatalog = async (cat: CatalogJson, message: string) => {
    const url = await ghPutCatalog(session.token, cat, message);
    notify({
      kind: "ok",
      text: `${message} — опубликуется на сайте через 1–2 минуты (CI)`,
      url: url || "https://github.com/x8haker/oktashop/commits/main",
    });
  };

  /** Удаление одного файла фото (если он есть в репо). */
  const deletePhoto = async (slug: string, n: number, silent = false) => {
    const path = productImgPath(slug, n);
    try {
      const { sha } = await ghGetFile(session.token, path);
      await ghDeleteFile(session.token, path, sha, `admin: удаление фото ${path}`);
    } catch (e) {
      if (!silent) throw e;
    }
  };

  // ---------- операции ----------

  const doDelete = async (p: RawProduct) => {
    if (!canEdit || !confirm(`Удалить «${p.name}» безвозвратно (товар + ${p.images.length} фото)?`)) return;
    setBusy("Чтение каталога…");
    try {
      const cat = await ghGetCatalog(session.token);
      for (let i = 0; i < p.images.length; i++) {
        setBusy(`Удаление фото ${i + 1}/${p.images.length}…`);
        await deletePhoto(p.slug, p.images[i], true);
      }
      setBusy("Коммит каталога…");
      await commitCatalog(
        { ...cat, products: cat.products.filter((x) => x.slug !== p.slug) },
        `admin: удаление товара ${p.slug}`
      );
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  };

  const doMove = async (slug: string, dir: -1 | 1) => {
    if (!canEdit) return;
    setBusy("Меняю порядок…");
    try {
      const cat = await ghGetCatalog(session.token);
      const i = cat.products.findIndex((x) => x.slug === slug);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= cat.products.length) return;
      const arr = [...cat.products];
      [arr[i], arr[j]] = [arr[j], arr[i]];
      await commitCatalog({ ...cat, products: arr }, `admin: порядок — ${slug} ${dir < 0 ? "↑" : "↓"}`);
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  };

  /** Сохранение формы: новый товар или правка существующего. */
  const doSave = async () => {
    if (!form || !canEdit) return;
    const f: RawProduct = {
      ...form,
      price: Math.max(0, Math.round(Number(form.price) || 0)),
      sizes: form.sizes,
      sku: form.sku.trim(),
    };

    // валидация
    if (!f.name.trim()) return notify({ kind: "err", text: "Укажите название" });
    if (!SLUG_RE.test(f.slug)) return notify({ kind: "err", text: "Slug — латиница, цифры и дефисы: my-product" });
    if (f.sku && bundleProducts.some((p) => p.sku === f.sku && p.slug !== f.slug))
      return notify({ kind: "err", text: `SKU ${f.sku} уже занят` });
    if (!isNewProduct && bundleProducts.some((p) => p.slug === f.slug && p.name !== f.name)) {
      /* slug не меняется у существующего — ок */
    }
    if (isNewProduct) {
      if (bundleProducts.some((p) => p.slug === f.slug))
        return notify({ kind: "err", text: `Товар со slug ${f.slug} уже существует` });
      if (files.length === 0) return notify({ kind: "err", text: "Загрузите хотя бы одно фото" });
    }

    setBusy("Чтение каталога…");
    try {
      const cat = await ghGetCatalog(session.token);
      const exists = cat.products.some((x) => x.slug === f.slug);

      if (isNewProduct && exists)
        return notify({ kind: "err", text: `Товар ${f.slug} уже добавлен кем-то ещё` });

      // 1) удаление снятых фото
      for (let i = 0; i < removed.length; i++) {
        setBusy(`Удаление фото ${i + 1}/${removed.length}…`);
        await deletePhoto(f.slug, removed[i]);
      }

      // 2) загрузка новых фото
      let nextNum = Math.max(0, ...f.images.filter((n) => !removed.includes(n))) + 1;
      const added: number[] = [];
      for (let i = 0; i < files.length; i++) {
        setBusy(`Загрузка фото ${i + 1}/${files.length}…`);
        const b64 = await fileToBase64(files[i]);
        await ghPutFile(
          session.token,
          productImgPath(f.slug, nextNum),
          { base64: b64 },
          `admin: фото ${f.slug} ${String(nextNum).padStart(2, "0")}`
        );
        added.push(nextNum++);
      }

      const images = [...f.images.filter((n) => !removed.includes(n)), ...added];
      const record: RawProduct = { ...f, images };

      // 3) запись каталога
      setBusy("Коммит каталога…");
      const products = exists
        ? cat.products.map((x) => (x.slug === f.slug ? record : x))
        : [...cat.products, record];
      await commitCatalog(
        { ...cat, products },
        exists ? `admin: правка товара ${f.slug}` : `admin: новый товар ${f.slug}`
      );

      setForm(null);
      setRemoved([]);
      setFiles([]);
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  };

  const startEdit = (slug: string) => {
    const p = bundleProducts.find((x) => x.slug === slug);
    if (!p) return;
    setForm(toRaw(p));
    setIsNewProduct(false);
    setRemoved([]);
    setFiles([]);
  };

  const startNew = () => {
    const nums = bundleProducts
      .map((p) => parseInt(p.id.replace(/\D/g, ""), 10))
      .filter((n) => !isNaN(n));
    const next = (nums.length ? Math.max(...nums) : 0) + 1;
    setForm({ ...EMPTY, id: `p${String(next).padStart(2, "0")}` });
    setIsNewProduct(true);
    setRemoved([]);
    setFiles([]);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-anton text-3xl">
          ТОВАРЫ <span className="text-lime">{bundleProducts.length}</span>
        </h2>
        <div className="flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск…"
            className="border border-dirty/20 bg-void px-3 py-2 font-mono text-xs text-dirty outline-none focus:border-lime"
          />
          <button
            onClick={startNew}
            disabled={!canEdit || !!busy}
            className="bg-lime px-4 py-2 font-mono text-[11px] tracking-[0.15em] text-void hover:bg-dirty disabled:opacity-40"
          >
            + НОВЫЙ ТОВАР
          </button>
        </div>
      </div>

      {!canEdit && (
        <p className="mt-4 border border-[#ff5c5c]/40 p-3 font-mono text-xs text-[#ff8f8f]">
          Режим просмотра: для изменений нужен GitHub-токен (вход → «+ ПОДКЛЮЧИТЬ GITHUB»).
        </p>
      )}

      {form && (
        <ProductForm
          form={form}
          setForm={setForm}
          isNew={isNewProduct}
          removed={removed}
          setRemoved={setRemoved}
          files={files}
          setFiles={setFiles}
          onSave={doSave}
          onCancel={() => {
            setForm(null);
            setRemoved([]);
            setFiles([]);
          }}
          disabled={!canEdit || !!busy}
        />
      )}

      {busy && (
        <div className="sticky top-20 z-10 mt-4 border border-lime/50 bg-void px-4 py-3 font-mono text-xs text-lime">
          ⏳ {busy}
        </div>
      )}

      <div className="mt-6 divide-y divide-dirty/10 border border-dirty/10">
        {list.map((p, idx) => (
          <div key={p.slug} className="flex items-center gap-4 p-3 hover:bg-asphalt/30">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={asset(`/products/${p.slug}/01.jpg`)}
              alt=""
              className="h-16 w-16 shrink-0 object-cover"
              loading="lazy"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-mono text-sm text-dirty">{p.name}</span>
                {p.isNew && (
                  <span className="bg-lime px-1.5 py-0.5 font-mono text-[9px] text-void">НОВОЕ</span>
                )}
              </div>
              <div className="mt-1 font-mono text-[11px] text-dirty/40">
                {p.slug} · {p.category} · {p.price} TJS · {p.sku} · фото: {p.images.length} · поз.{" "}
                {idx + 1}
              </div>
            </div>
            <div className="flex shrink-0 gap-1">
              <IconBtn title="Выше" disabled={!canEdit || !!busy} onClick={() => doMove(p.slug, -1)}>
                ↑
              </IconBtn>
              <IconBtn title="Ниже" disabled={!canEdit || !!busy} onClick={() => doMove(p.slug, 1)}>
                ↓
              </IconBtn>
              <IconBtn title="Редактировать" disabled={!canEdit || !!busy} onClick={() => startEdit(p.slug)}>
                ✎
              </IconBtn>
              <IconBtn title="Удалить" danger disabled={!canEdit || !!busy} onClick={() => doDelete(p)}>
                🗑
              </IconBtn>
            </div>
          </div>
        ))}
        {list.length === 0 && (
          <p className="p-8 text-center font-mono text-xs text-dirty/40">Ничего не найдено</p>
        )}
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-30 max-w-md border p-4 font-mono text-xs ${
            toast.kind === "ok" ? "border-lime/60 bg-void text-dirty" : "border-[#ff5c5c]/60 bg-void text-[#ff8f8f]"
          }`}
        >
          <div>{toast.kind === "ok" ? "✓" : "⚠"} {toast.text}</div>
          {toast.url && (
            <a href={toast.url} target="_blank" rel="noopener noreferrer" className="mt-2 block text-lime underline">
              открыть коммит →
            </a>
          )}
        </div>
      )}
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  title,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  title: string;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`h-9 w-9 border font-mono text-sm transition-colors disabled:opacity-30 ${
        danger
          ? "border-dirty/20 hover:border-[#ff5c5c] hover:text-[#ff5c5c]"
          : "border-dirty/20 hover:border-lime hover:text-lime"
      }`}
    >
      {children}
    </button>
  );
}

/** Форма товара: поля + фото (удаление существующих, загрузка новых). */
function ProductForm({
  form,
  setForm,
  isNew,
  removed,
  setRemoved,
  files,
  setFiles,
  onSave,
  onCancel,
  disabled,
}: {
  form: RawProduct;
  setForm: (f: RawProduct) => void;
  isNew: boolean;
  removed: number[];
  setRemoved: (v: number[]) => void;
  files: File[];
  setFiles: (v: File[]) => void;
  onSave: () => void;
  onCancel: () => void;
  disabled: boolean;
}) {
  const set = <K extends keyof RawProduct>(k: K, v: RawProduct[K]) => setForm({ ...form, [k]: v });
  const visible = form.images.filter((n) => !removed.includes(n));

  return (
    <div className="mt-6 border border-lime/40 bg-asphalt/30 p-5">
      <div className="flex items-center justify-between">
        <h3 className="font-anton text-2xl">
          {isNew ? "НОВЫЙ ТОВАР" : `РЕДАКТИРОВАНИЕ: ${form.slug}`}
        </h3>
        <button onClick={onCancel} className="font-mono text-[11px] tracking-widest text-dirty/50 hover:text-dirty">
          ОТМЕНА
        </button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Field label="НАЗВАНИЕ">
          <input
            value={form.name}
            onChange={(e) => set("name", e.target.value.toUpperCase())}
            className={inputCls}
          />
        </Field>
        <Field label="SLUG (URL: /product/slug/)">
          <input
            value={form.slug}
            onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
            disabled={!isNew}
            className={inputCls + " disabled:opacity-50"}
          />
        </Field>
        <Field label="КАТЕГОРИЯ">
          <select value={form.category} onChange={(e) => set("category", e.target.value)} className={inputCls}>
            {allCats.map((c) => (
              <option key={c.name} value={c.name} className="bg-void">
                {c.label} ({c.name})
              </option>
            ))}
          </select>
        </Field>
        <Field label="ЦЕНА, TJS">
          <input
            type="number"
            value={form.price}
            onChange={(e) => set("price", Number(e.target.value))}
            className={inputCls}
          />
        </Field>
        <Field label="РАЗМЕРЫ (через запятую)">
          <input
            value={form.sizes.join(", ")}
            onChange={(e) =>
              set(
                "sizes",
                e.target.value
                  .split(",")
                  .map((s) => s.trim().toUpperCase())
                  .filter(Boolean)
              )
            }
            className={inputCls}
          />
        </Field>
        <Field label="SKU">
          <input value={form.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} className={inputCls} />
        </Field>
        <Field label="ОПИСАНИЕ" wide>
          <textarea
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            rows={3}
            className={inputCls}
          />
        </Field>
        <label className="flex items-center gap-3 font-mono text-[11px] tracking-wider text-dirty/70">
          <input
            type="checkbox"
            checked={form.isNew}
            onChange={(e) => set("isNew", e.target.checked)}
            className="h-4 w-4 accent-lime"
          />
          ПОМЕТИТЬ «НОВОЕ» (попадёт в блок НОВИНКИ на главной)
        </label>
      </div>

      {/* фото */}
      <div className="mt-5">
        <p className="font-mono text-[11px] tracking-wider text-dirty/50">
          ФОТО {isNew ? "" : `(${visible.length} активных${removed.length ? `, снимается ${removed.length}` : ""})`}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          {visible.map((n) => (
            <div key={n} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset(`/products/${form.slug}/${String(n).padStart(2, "0")}.jpg`)}
                alt=""
                className="h-24 w-24 object-cover"
              />
              <button
                disabled={disabled}
                onClick={() => setRemoved([...removed, n])}
                title="Снять фото"
                className="absolute -right-2 -top-2 h-6 w-6 border border-dirty/40 bg-void font-mono text-xs text-dirty hover:border-[#ff5c5c] hover:text-[#ff5c5c] disabled:opacity-40"
              >
                ✕
              </button>
            </div>
          ))}
          {removed.map((n) => (
            <div key={`r${n}`} className="relative opacity-30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset(`/products/${form.slug}/${String(n).padStart(2, "0")}.jpg`)}
                alt=""
                className="h-24 w-24 grayscale"
              />
              <button
                disabled={disabled}
                onClick={() => setRemoved(removed.filter((x) => x !== n))}
                title="Вернуть фото"
                className="absolute -right-2 -top-2 h-6 w-6 border border-lime bg-void font-mono text-xs text-lime disabled:opacity-40"
              >
                ↺
              </button>
            </div>
          ))}
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-dirty/30 font-mono text-[10px] text-dirty/50 hover:border-lime hover:text-lime">
            + ФОТО
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={disabled}
              className="hidden"
              onChange={(e) => {
                setFiles([...files, ...Array.from(e.target.files || [])]);
                e.target.value = "";
              }}
            />
          </label>
          {files.map((f, i) => (
            <div key={`f${i}`} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={URL.createObjectURL(f)} alt="" className="h-24 w-24 object-cover" />
              <button
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
                title="Убрать"
                className="absolute -right-2 -top-2 h-6 w-6 border border-dirty/40 bg-void font-mono text-xs text-dirty hover:border-[#ff5c5c] hover:text-[#ff5c5c]"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 flex gap-3">
        <button
          onClick={onSave}
          disabled={disabled}
          className="bg-lime px-6 py-3 font-mono text-[11px] tracking-[0.2em] text-void hover:bg-dirty disabled:opacity-40"
        >
          {isNew ? "ДОБАВИТЬ И ОПУБЛИКОВАТЬ" : "СОХРАНИТЬ"}
        </button>
        <button
          onClick={onCancel}
          disabled={disabled}
          className="border border-dirty/20 px-6 py-3 font-mono text-[11px] tracking-[0.2em] text-dirty/70 hover:text-dirty disabled:opacity-40"
        >
          ОТМЕНА
        </button>
      </div>
      <p className="mt-3 font-mono text-[10px] text-dirty/40">
        Сохранение = коммит в GitHub через API → CI автоматически публикует изменения (~1–2 минуты).
      </p>
    </div>
  );
}

const inputCls =
  "w-full border border-dirty/20 bg-void px-3 py-2 font-mono text-sm text-dirty outline-none focus:border-lime";

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={`block ${wide ? "md:col-span-2" : ""}`}>
      <span className="mb-1 block font-mono text-[10px] tracking-[0.15em] text-dirty/50">{label}</span>
      {children}
    </label>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result);
      resolve(s.slice(s.indexOf(",") + 1));
    };
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}
