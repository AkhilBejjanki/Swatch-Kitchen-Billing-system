import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { Navigate, NavLink, Route, Routes, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, CreditCard, Edit3, FileDown, LayoutDashboard, LogOut, Menu as MenuIcon, Plus, ReceiptText, Search, Settings, ShoppingCart, Trash2, Utensils } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { ApiError, apiRequest, checkPrintServer, fetchDailyReport, fetchMenu, fetchOrders, login, printOrder } from "./lib/api";
import { formatRupees, formatToken, todayIso } from "./lib/format";
import { useAuthStore } from "./store/auth.store";
import { useCartStore } from "./store/cart.store";
import type { CartLine, Category, DailyReport, Item, PaymentMode, ToastMessage, Variant } from "./types";

function useToasts() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pushToast = (tone: ToastMessage["tone"], message: string) => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { id, tone, message }]);
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 3000);
  };
  return { toasts, pushToast };
}

function ToastStack({ toasts }: { toasts: ToastMessage[] }) {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`rounded-lg border bg-white p-3 text-sm shadow-sm ${
            toast.tone === "success" ? "border-brand-green bg-light-green" : toast.tone === "warning" ? "border-amber-500 bg-amber-50" : "border-red-500 bg-red-50"
          }`}
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}

function Button({ children, tone = "primary", type = "button", onClick, disabled, className = "" }: {
  children: ReactNode;
  tone?: "primary" | "danger" | "ghost";
  type?: "button" | "submit";
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const toneClasses = {
    primary: "bg-brand-green text-white hover:bg-accent-green",
    danger: "bg-red-500 text-white hover:opacity-90",
    ghost: "border border-gray-200 bg-white text-gray-900 hover:bg-gray-50"
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${toneClasses[tone]} ${className}`}
    >
      {children}
    </button>
  );
}

function ProtectedRoute({ role, children }: { role?: "admin"; children: ReactNode }) {
  const { token, user } = useAuthStore();
  if (!token || !user) return <Navigate to="/" replace />;
  if (role === "admin" && user.role !== "admin") return <Navigate to="/billing" replace />;
  return <>{children}</>;
}

function LoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: () => login(email, password),
    onSuccess: (session) => {
      setSession(session.token, session.user);
      navigate(session.user.role === "admin" ? "/admin" : "/billing", { replace: true });
    },
    onError: () => setError("Incorrect username or password")
  });

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <form
        className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          mutation.mutate();
        }}
      >
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-green text-white">
            <Utensils size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Swach Kitchen</h1>
            <p className="text-sm text-gray-500">Billing System</p>
          </div>
        </div>
        <label className="mb-4 block text-sm font-medium text-gray-900">
          Username
          <input className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-green" value={email} onChange={(event) => setEmail(event.target.value)} type="email" required />
        </label>
        <label className="mb-4 block text-sm font-medium text-gray-900">
          Password
          <input className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-green" value={password} onChange={(event) => setPassword(event.target.value)} type="password" required />
        </label>
        {error ? <p className="mb-4 rounded-lg border border-red-500 bg-red-50 px-3 py-2 text-sm text-red-500">{error}</p> : null}
        <Button type="submit" disabled={mutation.isPending} className="w-full">
          {mutation.isPending ? "Signing in..." : "Login"}
        </Button>
      </form>
    </main>
  );
}

function AdminShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { clearSession } = useAuthStore();
  const links = [
    { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
    { to: "/admin/menu", label: "Menu", icon: MenuIcon },
    { to: "/admin/reports", label: "Reports", icon: BarChart3 },
    { to: "/admin/settings", label: "Settings", icon: Settings }
  ];
  return (
    <div className="min-h-screen bg-gray-50 md:pl-60">
      <aside className="fixed left-0 top-0 hidden h-screen w-60 flex-col bg-gray-900 p-4 text-white md:flex">
        <div className="mb-8 flex items-center gap-3 font-bold">
          <Utensils className="text-brand-green" /> Swach Kitchen
        </div>
        <nav className="flex flex-1 flex-col gap-2">
          {links.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === "/admin"} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${isActive ? "bg-brand-green/20 text-brand-green" : "text-white hover:bg-white/10"}`}>
              <link.icon size={18} /> {link.label}
            </NavLink>
          ))}
          <NavLink to="/billing" className="mt-4 flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white hover:bg-white/10">
            <ReceiptText size={18} /> Go to Billing
          </NavLink>
        </nav>
        <button className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/10" onClick={() => { clearSession(); navigate("/"); }}>
          <LogOut size={18} /> Logout
        </button>
      </aside>
      <main className="p-4 pb-20 md:p-6">{children}</main>
      <nav className="fixed bottom-0 left-0 right-0 grid grid-cols-3 border-t border-gray-200 bg-white md:hidden">
        {links.slice(0, 3).map((link) => (
          <NavLink key={link.to} to={link.to} end={link.to === "/admin"} className={({ isActive }) => `flex flex-col items-center gap-1 px-2 py-2 text-xs ${isActive ? "text-brand-green" : "text-gray-500"}`}>
            <link.icon size={18} /> {link.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-2 text-[32px] font-bold text-gray-900">{value}</p>
    </div>
  );
}

function AdminDashboard() {
  const token = useAuthStore((state) => state.token);
  const date = todayIso();
  const report = useQuery({ queryKey: ["report", date], queryFn: () => fetchDailyReport(token ?? "", date), enabled: Boolean(token) });
  const data = report.data;
  const total = data?.total_revenue_paise ?? 0;
  const cashPercent = total ? Math.round(((data?.payment_mode_breakdown.cash ?? 0) / total) * 100) : 0;
  const upiPercent = total ? Math.round(((data?.payment_mode_breakdown.upi ?? 0) / total) * 100) : 0;
  return (
    <AdminShell>
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatRupees(total)} />
        <StatCard label="Orders" value={String(data?.order_count ?? 0)} />
        <StatCard label="Cash %" value={`${cashPercent}%`} />
        <StatCard label="UPI %" value={`${upiPercent}%`} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="section-label mb-4 text-gray-500">Recent Orders</h2>
          {!data?.recent_orders.length ? <p className="text-sm text-gray-500">No orders recorded today</p> : <OrderTable orders={data.recent_orders} compact />}
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="section-label mb-4 text-gray-500">Top Items</h2>
          {!data?.top_items.length ? <p className="text-sm text-gray-500">No orders recorded today</p> : data.top_items.slice(0, 5).map((item) => (
            <div key={item.item_name} className="mb-3">
              <div className="flex justify-between text-sm"><span>{item.item_name}</span><span>{item.quantity}</span></div>
              <div className="mt-1 h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-brand-green" style={{ width: `${Math.min(100, item.quantity * 10)}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}

function OrderTable({ orders, compact = false }: { orders: Array<{ token_number: number; created_at: string; total_paise: number; payment_mode: PaymentMode; order_items: CartLine[] }>; compact?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-gray-50 text-gray-500">
          <tr>
            <th className="px-3 py-2">Token</th>
            <th className="px-3 py-2">Time</th>
            {!compact ? <th className="px-3 py-2">Items</th> : null}
            <th className="px-3 py-2">Total</th>
            <th className="px-3 py-2">Payment</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={`${order.token_number}-${order.created_at}`} className="border-b border-gray-100 hover:bg-gray-50">
              <td className="px-3 py-2 font-mono font-bold">{formatToken(order.token_number)}</td>
              <td className="px-3 py-2">{new Date(order.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</td>
              {!compact ? <td className="px-3 py-2">{order.order_items.map((item) => `${item.quantity}x ${item.item_name} ${item.variant_label}`).join(", ")}</td> : null}
              <td className="px-3 py-2 font-semibold">{formatRupees(order.total_paise)}</td>
              <td className="px-3 py-2 capitalize">{order.payment_mode}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MenuManager() {
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const menu = useQuery({ queryKey: ["menu", "all"], queryFn: () => fetchMenu(token ?? "", true), enabled: Boolean(token) });
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [menuError, setMenuError] = useState("");
  const categories = menu.data ?? [];
  const selectedCategory = categories.find((category) => category.id === selectedCategoryId) ?? categories[0];

  useEffect(() => {
    if (!selectedCategoryId && categories[0]) setSelectedCategoryId(categories[0].id);
  }, [categories, selectedCategoryId]);

  const saveItem = useMutation({
    mutationFn: (item: Partial<Item> & { variants: Array<Pick<Variant, "label" | "price_paise" | "display_order">> }) =>
      apiRequest(editingItem ? `/api/menu/items/${editingItem.id}` : "/api/menu/items", token, {
        method: editingItem ? "PUT" : "POST",
        body: JSON.stringify(item)
      }),
    onSuccess: () => {
      setEditingItem(null);
      setMenuError("");
      queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (error) => setMenuError(error instanceof Error ? error.message : "Item could not be saved")
  });
  const saveCategory = useMutation({
    mutationFn: (category: Pick<Category, "name" | "display_order"> & { id?: string }) =>
      apiRequest(category.id ? `/api/menu/categories/${category.id}` : "/api/menu/categories", token, {
        method: category.id ? "PUT" : "POST",
        body: JSON.stringify({ name: category.name, display_order: category.display_order })
      }),
    onSuccess: () => {
      setEditingCategory(null);
      setMenuError("");
      queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (error) => setMenuError(error instanceof Error ? error.message : "Category could not be saved")
  });
  const deleteCategory = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/menu/categories/${id}`, token, { method: "DELETE" }),
    onSuccess: () => {
      setSelectedCategoryId("");
      queryClient.invalidateQueries({ queryKey: ["menu"] });
    },
    onError: (error) => setMenuError(error instanceof Error ? error.message : "Category could not be deleted")
  });
  const deleteItem = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/menu/items/${id}`, token, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["menu"] }),
    onError: (error) => setMenuError(error instanceof Error ? error.message : "Item could not be deleted")
  });
  const toggleAvailability = useMutation({
    mutationFn: (item: Item) => apiRequest(`/api/menu/items/${item.id}/availability`, token, {
      method: "PATCH",
      body: JSON.stringify({ is_available: !item.is_available })
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["menu"] }),
    onError: (error) => setMenuError(error instanceof Error ? error.message : "Availability could not be updated")
  });

  return (
    <AdminShell>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Menu Manager</h1>
        <Button onClick={() => setEditingItem({ id: "", category_id: selectedCategory?.id ?? "", name: "", is_available: true, display_order: 0, created_at: "", updated_at: "", variants: [{ id: "", item_id: "", label: "Full", price_paise: 10000, display_order: 0 }] })}>
          <span className="inline-flex items-center gap-2"><Plus size={16} /> Add Item</span>
        </Button>
      </div>
      {menuError ? <div className="mb-4 rounded-lg border border-red-500 bg-red-50 px-3 py-2 text-sm text-red-500">{menuError}</div> : null}
      <div className="grid gap-4 lg:grid-cols-[200px_1fr]">
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <Button tone="ghost" className="mb-3 w-full" onClick={() => setEditingCategory({ id: "", name: "", display_order: categories.length + 1, created_at: "", items: [] })}>
            <span className="inline-flex items-center gap-2"><Plus size={16} /> Category</span>
          </Button>
          {categories.length ? categories.map((category) => (
            <div key={category.id} className={`mb-1 grid grid-cols-[1fr_28px] items-center rounded-lg ${selectedCategory?.id === category.id ? "bg-brand-green text-white" : "hover:bg-gray-50"}`}>
              <button className="min-w-0 px-3 py-2 text-left text-sm" onClick={() => setSelectedCategoryId(category.id)}>
                {category.name}
              </button>
              <button className="p-1" title="Edit category" onClick={() => setEditingCategory(category)}><Edit3 size={14} /></button>
            </div>
          )) : <p className="p-3 text-sm text-gray-500">No categories yet</p>}
        </div>
        <div className="grid gap-3">
          {!selectedCategory?.items.length ? <div className="rounded-2xl bg-white p-8 text-sm text-gray-500 shadow-sm">No items in this category yet</div> : selectedCategory.items.map((item) => (
            <div key={item.id} className="rounded-xl border border-gray-100 bg-white p-4 shadow-item-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-medium">{item.name}</h2>
                  <p className="text-sm text-gray-500">{item.variants.map((variant) => `${variant.label} ${formatRupees(variant.price_paise)}`).join(" / ")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button className={`rounded-full px-3 py-1 text-sm ${item.is_available ? "bg-light-green text-brand-green" : "bg-gray-100 text-gray-500"}`} onClick={() => toggleAvailability.mutate(item)}>
                    {item.is_available ? "Available Today" : "Out of stock"}
                  </button>
                  <Button tone="ghost" onClick={() => setEditingItem(item)}>Edit</Button>
                  <Button tone="danger" onClick={() => window.confirm("Delete this item?") && deleteItem.mutate(item.id)}><Trash2 size={16} /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {editingItem ? <ItemDrawer item={editingItem} categories={categories} onClose={() => setEditingItem(null)} onSave={(item) => saveItem.mutate(item)} /> : null}
      {editingCategory ? (
        <CategoryDrawer
          category={editingCategory}
          onClose={() => setEditingCategory(null)}
          onSave={(category) => saveCategory.mutate(category)}
          onDelete={(category) => {
            if (category.id && window.confirm("Delete this category and all its items?")) deleteCategory.mutate(category.id);
          }}
        />
      ) : null}
    </AdminShell>
  );
}

function CategoryDrawer({ category, onClose, onSave, onDelete }: {
  category: Category;
  onClose: () => void;
  onSave: (category: Pick<Category, "name" | "display_order"> & { id?: string }) => void;
  onDelete: (category: Category) => void;
}) {
  const [name, setName] = useState(category.name);
  const [displayOrder, setDisplayOrder] = useState(category.display_order);
  const canSave = name.trim().length > 0;
  return (
    <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm">
      <aside className="ml-auto h-full w-full max-w-sm overflow-y-auto bg-white p-6 shadow-xl">
        <h2 className="mb-6 text-xl font-bold">{category.id ? "Edit Category" : "Add Category"}</h2>
        <label className="mb-4 block text-sm font-medium">
          Category name
          <input className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-green" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="mb-6 block text-sm font-medium">
          Display order
          <input className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-green" type="number" min="0" value={displayOrder} onChange={(event) => setDisplayOrder(Number(event.target.value))} />
        </label>
        <div className="flex justify-between gap-2">
          {category.id ? <Button tone="danger" onClick={() => onDelete(category)}>Delete</Button> : <span />}
          <div className="flex gap-2">
            <Button tone="ghost" onClick={onClose}>Cancel</Button>
            <Button disabled={!canSave} onClick={() => onSave({ id: category.id || undefined, name: name.trim(), display_order: displayOrder })}>Save</Button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function ItemDrawer({ item, categories, onClose, onSave }: { item: Item; categories: Category[]; onClose: () => void; onSave: (item: Partial<Item> & { variants: Array<Pick<Variant, "label" | "price_paise" | "display_order">> }) => void }) {
  const [name, setName] = useState(item.name);
  const [categoryId, setCategoryId] = useState(item.category_id || categories[0]?.id || "");
  const [isAvailable, setIsAvailable] = useState(item.is_available);
  const [variants, setVariants] = useState(item.variants.map((variant) => ({ label: variant.label, price_paise: variant.price_paise, display_order: variant.display_order })));
  const validVariants = variants.filter((variant) => variant.label.trim().length > 0 && variant.price_paise > 0);
  const canSave = name.trim().length > 0 && categoryId.length > 0 && validVariants.length > 0;
  return (
    <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm">
      <aside className="ml-auto h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl">
        <h2 className="mb-6 text-xl font-bold">{item.id ? "Edit Item" : "Add Item"}</h2>
        <label className="mb-4 block text-sm font-medium">Item name<input className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 focus:ring-2 focus:ring-brand-green" value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="mb-4 block text-sm font-medium">Category<select className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="mb-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={isAvailable} onChange={(event) => setIsAvailable(event.target.checked)} /> Available Today</label>
        <div className="mb-4">
          <p className="section-label mb-2 text-gray-500">Variants</p>
          {variants.map((variant, index) => (
            <div key={`${variant.label}-${index}`} className="mb-2 grid grid-cols-[1fr_120px_40px] gap-2">
              <input className="min-w-0 rounded-lg border border-gray-300 px-3 py-2" value={variant.label} onChange={(event) => setVariants((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, label: event.target.value } : entry))} />
              <input className="rounded-lg border border-gray-300 px-3 py-2" type="number" min="1" value={variant.price_paise / 100} onChange={(event) => setVariants((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, price_paise: Math.max(1, Math.round(Number(event.target.value) * 100)) } : entry))} />
              <button className="rounded-lg border border-gray-200" onClick={() => setVariants((current) => current.filter((_, entryIndex) => entryIndex !== index))}><Trash2 size={16} className="mx-auto" /></button>
            </div>
          ))}
          <Button tone="ghost" onClick={() => setVariants((current) => [...current, { label: "", price_paise: 100, display_order: current.length }])}>Add Variant</Button>
        </div>
        <div className="flex justify-end gap-2"><Button tone="ghost" onClick={onClose}>Cancel</Button><Button disabled={!canSave} onClick={() => onSave({ name: name.trim(), category_id: categoryId, is_available: isAvailable, display_order: item.display_order, variants: validVariants.map((variant, index) => ({ ...variant, label: variant.label.trim(), display_order: index })) })}>Save</Button></div>
      </aside>
    </div>
  );
}

function BillingScreen() {
  const { token, user, clearSession } = useAuthStore();
  const navigate = useNavigate();
  const { toasts, pushToast } = useToasts();
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState<Item | null>(null);
  const [error, setError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const cart = useCartStore();
  const menu = useQuery({ queryKey: ["menu"], queryFn: () => fetchMenu(token ?? "", false), enabled: Boolean(token), staleTime: 30000 });

  useEffect(() => {
    if (menu.error instanceof ApiError && menu.error.status === 401) {
      setSessionExpired(true);
    }
  }, [menu.error]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, []);

  useEffect(() => {
    if (!online || !token) return;
    void processOfflineQueue(token).then((synced) => {
      if (synced > 0) pushToast("success", `${synced} orders synced`);
    }).catch(() => {
      pushToast("warning", "Offline bills will sync when the connection is stable");
    });
  }, [online, token]);

  const categories = menu.data ?? [];
  useEffect(() => {
    if (!selectedCategoryId && categories[0]) setSelectedCategoryId(categories[0].id);
  }, [categories, selectedCategoryId]);

  const visibleItems = useMemo(() => {
    const category = categories.find((entry) => entry.id === selectedCategoryId) ?? categories[0];
    const items = category?.items ?? [];
    return items.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  }, [categories, search, selectedCategoryId]);

  const doPrint = async () => {
    setError("");
    if (!cart.lines.length) { setError("Add at least one item before printing"); return; }
    if (!cart.paymentMode) { setError("Select payment method"); return; }
    try {
      const offlineToken = !online ? nextOfflineToken() : undefined;
      const order = await printOrder(token ?? "", { total_paise: cart.totalPaise(), payment_mode: cart.paymentMode, items: cart.lines, offline_token: offlineToken });
      if (offlineToken && cart.paymentMode) queueOfflineOrder({ total_paise: cart.totalPaise(), payment_mode: cart.paymentMode, items: cart.lines });
      pushToast("success", `Bill printed. Token ${formatToken(order.token_number)}`);
      cart.clearCart();
    } catch (printError) {
      if (printError instanceof ApiError && printError.status === 401) {
        setSessionExpired(true);
        return;
      }
      const message = printError instanceof Error ? printError.message : "Printer not found. Check USB connection.";
      pushToast("error", message);
    }
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Enter") void doPrint();
      if (event.key === "Escape") cart.clearCart();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  return (
    <main className="h-screen overflow-hidden bg-gray-50 text-sm">
      <ToastStack toasts={toasts} />
      <div className="hidden h-full min-[1024px]:grid min-[1024px]:grid-rows-[56px_1fr]">
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4">
          <div><strong>Swach Kitchen</strong><span className="ml-3 text-gray-500">{new Date().toLocaleDateString("en-IN")} {new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span></div>
          <div className="flex items-center gap-3"><span>{user?.name}</span><Button tone="ghost" onClick={() => { clearSession(); navigate("/"); }}>Logout</Button></div>
        </header>
        {!online ? <div className="fixed left-0 right-0 top-14 z-30 bg-amber-500 px-4 py-2 text-center font-medium text-white">No internet connection. Bills will sync when reconnected.</div> : null}
        <div className="grid min-h-0 grid-cols-[180px_1fr_320px]">
          <aside className="overflow-y-auto border-r border-gray-200 bg-white p-3">
            {categories.map((category) => <button key={category.id} onClick={() => setSelectedCategoryId(category.id)} className={`mb-2 w-full rounded-full px-4 py-2 text-left text-[13px] font-medium ${selectedCategoryId === category.id ? "bg-brand-green text-white" : "text-gray-600 hover:bg-gray-100"}`}>{category.name}</button>)}
          </aside>
          <section className="min-w-0 overflow-y-auto p-4">
            <div className="mb-4 flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2"><Search size={18} className="text-gray-500" /><input className="w-full outline-none" placeholder="Search items" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            {menu.isLoading ? <SkeletonGrid /> : !categories.length ? <EmptyState text="No items in menu - ask admin to add items" /> : !visibleItems.length ? <EmptyState text="No matching items" /> : <div className="grid grid-cols-2 gap-3 min-[1366px]:grid-cols-3">{visibleItems.map((item) => <ItemCard key={item.id} item={item} onClick={() => item.is_available && setSelectedItem(item)} />)}</div>}
          </section>
          <CartPanel error={error} onPrint={() => void doPrint()} />
        </div>
      </div>
      <div className="flex h-full items-center justify-center p-6 text-center min-[1024px]:hidden">
        <div className="rounded-2xl bg-white p-6 shadow-sm">Billing screen requires a laptop or desktop screen at least 1024px wide.</div>
      </div>
      {selectedItem ? <VariantModal item={selectedItem} onClose={() => setSelectedItem(null)} /> : null}
      {sessionExpired ? (
        <SessionExpiredModal onLogin={() => {
          clearSession();
          navigate("/");
        }} />
      ) : null}
    </main>
  );
}

function SessionExpiredModal({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-2 text-xl font-bold">Session expired</h2>
        <p className="mb-6 text-sm text-gray-500">Session expired. Please log in again. The current cart is saved on this laptop.</p>
        <Button onClick={onLogin} className="w-full">Go to Login</Button>
      </div>
    </div>
  );
}

function nextOfflineToken(): string {
  const key = `swach-offline-${todayIso()}`;
  const next = Number(localStorage.getItem(key) ?? "0") + 1;
  localStorage.setItem(key, String(next));
  return `OFFLINE-${String(next).padStart(3, "0")}`;
}

interface OfflineOrderPayload {
  total_paise: number;
  payment_mode: PaymentMode;
  items: CartLine[];
}

const offlineQueueKey = "swach-offline-order-queue";

function readOfflineQueue(): OfflineOrderPayload[] {
  const raw = localStorage.getItem(offlineQueueKey);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as OfflineOrderPayload[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function queueOfflineOrder(payload: OfflineOrderPayload): void {
  const queue = readOfflineQueue();
  localStorage.setItem(offlineQueueKey, JSON.stringify([...queue, payload]));
}

async function processOfflineQueue(token: string): Promise<number> {
  const queue = readOfflineQueue();
  if (!queue.length) return 0;
  let synced = 0;
  const remaining: OfflineOrderPayload[] = [];
  for (const order of queue) {
    try {
      await apiRequest("/api/orders", token, { method: "POST", body: JSON.stringify(order) });
      synced += 1;
    } catch {
      remaining.push(order);
    }
  }
  localStorage.setItem(offlineQueueKey, JSON.stringify(remaining));
  return synced;
}

function ItemCard({ item, onClick }: { item: Item; onClick: () => void }) {
  const lowest = Math.min(...item.variants.map((variant) => variant.price_paise));
  return (
    <button onClick={onClick} disabled={!item.is_available} className="min-h-28 rounded-xl border border-gray-100 bg-white p-4 text-left shadow-item-card transition hover:border-brand-green active:bg-light-green disabled:cursor-not-allowed disabled:bg-gray-100 disabled:opacity-40">
      <h3 className="text-[15px] font-medium">{item.name}</h3>
      <p className="mt-2 text-sm text-gray-500">{item.variants.map((variant) => variant.label).join(" / ")}</p>
      <p className="mt-3 text-base font-semibold">{formatRupees(lowest)}</p>
    </button>
  );
}

function VariantModal({ item, onClose }: { item: Item; onClose: () => void }) {
  const addItem = useCartStore((state) => state.addItem);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-xl font-bold">{item.name}</h2>
        <div className="grid gap-3">
          {item.variants.map((variant) => <Button key={variant.id} tone="ghost" className="flex justify-between py-4 text-left" onClick={() => { addItem({ item_id: item.id, variant_id: variant.id, item_name: item.name, variant_label: variant.label, price_paise: variant.price_paise, quantity: 1 }); onClose(); }}><span>{variant.label}</span><span>{formatRupees(variant.price_paise)}</span></Button>)}
        </div>
      </div>
    </div>
  );
}

function CartPanel({ error, onPrint }: { error: string; onPrint: () => void }) {
  const cart = useCartStore();
  return (
    <aside className="flex min-h-0 flex-col border-l border-gray-200 bg-white">
      <div className="flex items-center gap-2 border-b border-gray-200 p-4"><ShoppingCart size={18} /><h2 className="font-semibold">Cart</h2></div>
      <div className="flex-1 overflow-y-auto p-4">
        {!cart.lines.length ? <p className="text-sm text-gray-500">Cart is empty</p> : cart.lines.map((line) => (
          <div key={`${line.item_id}-${line.variant_id}`} className="mb-3 border-b border-gray-100 pb-3">
            <div className="flex justify-between gap-2"><div><p className="font-medium">{line.item_name}</p><p className="text-gray-500">{line.variant_label}</p></div><p className="font-semibold">{formatRupees(line.price_paise * line.quantity)}</p></div>
            <div className="mt-2 flex items-center gap-2"><Button tone="ghost" onClick={() => cart.updateQuantity(line.item_id, line.variant_id, line.quantity - 1)}>-</Button><span>{line.quantity}</span><Button tone="ghost" onClick={() => cart.updateQuantity(line.item_id, line.variant_id, line.quantity + 1)}>+</Button><button className="ml-auto text-red-500" onClick={() => cart.removeItem(line.item_id, line.variant_id)}><Trash2 size={16} /></button></div>
          </div>
        ))}
      </div>
      <div className="border-t border-gray-200 p-4">
        <div className="mb-3 grid grid-cols-3 gap-2">{(["cash", "upi", "card"] as PaymentMode[]).map((mode) => <button key={mode} className={`rounded-lg border px-3 py-2 capitalize ${cart.paymentMode === mode ? "bg-brand-green text-white" : "border-gray-200"}`} onClick={() => cart.setPaymentMode(mode)}>{mode}</button>)}</div>
        {error ? <p className="mb-3 rounded-lg border border-red-500 bg-red-50 px-3 py-2 text-red-500">{error}</p> : null}
        <div className="mb-3 flex items-center justify-between"><span>Total</span><strong className="text-[28px]">{formatRupees(cart.totalPaise())}</strong></div>
        <Button className="w-full py-3" onClick={onPrint}><span className="inline-flex items-center justify-center gap-2"><CreditCard size={18} /> PRINT BILL</span></Button>
      </div>
    </aside>
  );
}

function SkeletonGrid() {
  return <div className="grid grid-cols-3 gap-3">{Array.from({ length: 9 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl bg-gray-100" />)}</div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-2xl bg-white p-10 text-center text-gray-500 shadow-sm">{text}</div>;
}

function ReportsPage() {
  const token = useAuthStore((state) => state.token);
  const [date, setDate] = useState(todayIso());
  const orders = useQuery({ queryKey: ["orders", date], queryFn: () => fetchOrders(token ?? "", date), enabled: Boolean(token) });
  const report = useQuery({ queryKey: ["report", date], queryFn: () => fetchDailyReport(token ?? "", date), enabled: Boolean(token) });
  const exportPdf = (data: DailyReport) => {
    const doc = new jsPDF();
    doc.text(`Swach Kitchen Daily Report - ${date}`, 14, 14);
    autoTable(doc, { head: [["Token", "Time", "Items", "Total", "Payment Mode"]], body: (orders.data ?? []).map((order) => [formatToken(order.token_number), new Date(order.created_at).toLocaleTimeString("en-IN"), order.order_items.map((item) => `${item.quantity}x ${item.item_name}`).join(", "), formatRupees(order.total_paise), order.payment_mode]) });
    doc.save(`swach-report-${date}.pdf`);
  };
  const exportXlsx = () => {
    const rows = (orders.data ?? []).map((order) => ({ Token: formatToken(order.token_number), Time: new Date(order.created_at).toLocaleTimeString("en-IN"), Items: order.order_items.map((item) => `${item.quantity}x ${item.item_name}`).join(", "), Total: order.total_paise / 100, "Payment Mode": order.payment_mode }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Daily Report");
    XLSX.writeFile(workbook, `swach-report-${date}.xlsx`);
  };
  return (
    <AdminShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Reports</h1><input type="date" className="rounded-lg border border-gray-300 px-3 py-2" value={date} onChange={(event) => setDate(event.target.value)} /></div>
      <div className="mb-6 grid gap-4 sm:grid-cols-3"><StatCard label="Revenue" value={formatRupees(report.data?.total_revenue_paise ?? 0)} /><StatCard label="Orders" value={String(report.data?.order_count ?? 0)} /><StatCard label="UPI" value={formatRupees(report.data?.payment_mode_breakdown.upi ?? 0)} /></div>
      <div className="mb-4 flex gap-2"><Button tone="ghost" onClick={() => report.data && exportPdf(report.data)}><span className="inline-flex items-center gap-2"><FileDown size={16} /> Export PDF</span></Button><Button tone="ghost" onClick={exportXlsx}>Export Excel</Button></div>
      <div className="rounded-2xl bg-white p-6 shadow-sm">{!orders.data?.length ? <p className="text-sm text-gray-500">No orders recorded today</p> : <OrderTable orders={orders.data} />}</div>
    </AdminShell>
  );
}

function SettingsPage() {
  const [status, setStatus] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [message, setMessage] = useState("");
  const testPrinterServer = async () => {
    setStatus("checking");
    setMessage("");
    try {
      const result = await checkPrintServer();
      setStatus(result.ok ? "ok" : "error");
      setMessage(result.ok ? "Printer server is running" : "Printer server did not respond correctly");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Printer server not running. Please restart the laptop or contact support.");
    }
  };
  return (
    <AdminShell>
      <h1 className="mb-6 text-2xl font-bold">Settings</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="section-label mb-4 text-gray-500">Kitchen</h2>
          <div className="rounded-lg border border-gray-200 px-3 py-2 text-sm">Swach Kitchen</div>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="section-label mb-4 text-gray-500">Printer Server</h2>
          <p className="mb-4 text-sm text-gray-500">Local print endpoint: http://localhost:5000</p>
          <Button onClick={() => void testPrinterServer()} disabled={status === "checking"}>{status === "checking" ? "Checking..." : "Test Printer Server"}</Button>
          {message ? <p className={`mt-4 rounded-lg border px-3 py-2 text-sm ${status === "ok" ? "border-brand-green bg-light-green text-brand-green" : "border-red-500 bg-red-50 text-red-500"}`}>{message}</p> : null}
        </div>
      </div>
    </AdminShell>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/billing" element={<ProtectedRoute><BillingScreen /></ProtectedRoute>} />
      <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/menu" element={<ProtectedRoute role="admin"><MenuManager /></ProtectedRoute>} />
      <Route path="/admin/reports" element={<ProtectedRoute role="admin"><ReportsPage /></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute role="admin"><SettingsPage /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
