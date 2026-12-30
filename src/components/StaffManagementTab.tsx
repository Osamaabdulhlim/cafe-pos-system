import { useState } from 'react';
import { Plus, Pencil, Trash2, KeyRound, ShieldCheck, UserX, UserCheck, X } from 'lucide-react';
import { ROLE_LABELS, StaffUser, UserRole } from '../types/pos';
import { ConfirmDialog } from './ConfirmDialog';

interface StaffManagementTabProps {
  users: StaffUser[];
  currentUserId: string;
  onUpsertUser: (input: {
    id?: string;
    full_name: string;
    role: UserRole;
    pin?: string;
    is_active: boolean;
  }) => boolean;
  onDeleteUser: (userId: string) => void;
}

export function StaffManagementTab({
  users,
  currentUserId,
  onUpsertUser,
  onDeleteUser,
}: StaffManagementTabProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<{
    id?: string;
    full_name: string;
    role: UserRole;
    pin: string;
    is_active: boolean;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);

  const openCreate = () => {
    setDraft({
      full_name: '',
      role: 'cashier',
      pin: '',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u: StaffUser) => {
    setDraft({
      id: u.id,
      full_name: u.full_name,
      role: u.role,
      pin: '',
      is_active: u.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const ok = onUpsertUser({
      id: draft.id,
      full_name: draft.full_name,
      role: draft.role,
      pin: draft.pin.trim() || undefined,
      is_active: draft.is_active,
    });
    if (ok) {
      setModalOpen(false);
      setDraft(null);
    }
  };

  const activeAdminCount = users.filter((u) => u.role === 'admin' && u.is_active).length;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] overflow-hidden">
        <div className="p-5 border-b border-[#EFE7DC] dark:border-[#2E251F] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
              الموظفين والصلاحيات ({users.length})
            </h2>
            <p className="text-xs text-[#7A6A5C] dark:text-[#ABA094] mt-0.5">
              إضافة الموظفين، تحديد الدور، تغيير الأرقام السرية (PIN)، وتعطيل الحسابات.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[42px] px-4 rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] text-white text-sm font-extrabold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            موظف جديد
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm min-w-[680px]">
            <thead className="bg-[#FAF8F4] dark:bg-[#26201B] text-[#6A5A4C] dark:text-[#B4A698] text-xs font-bold border-b border-[#EFE7DC] dark:border-[#2E251F]">
              <tr>
                <th className="px-4 py-3">اسم الموظف</th>
                <th className="px-4 py-3">الدور / الصلاحية</th>
                <th className="px-4 py-3">الرقم السري (PIN)</th>
                <th className="px-4 py-3">الحالة</th>
                <th className="px-4 py-3 text-left">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7DC] dark:divide-[#2E251F]">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                const isLastActiveAdmin =
                  u.role === 'admin' && u.is_active && activeAdminCount <= 1;

                return (
                  <tr key={u.id} className="hover:bg-[#FAF8F4] dark:hover:bg-[#251F1B]">
                    <td className="px-4 py-3 font-bold text-[#211A15] dark:text-[#F3ECE4]">
                      {u.full_name}
                      {isSelf && (
                        <span className="mr-2 text-[11px] font-semibold text-[#9A5323] dark:text-[#DF915B]">
                          (أنت)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#4E3E31] dark:text-[#DDD1C4] font-semibold">
                      {ROLE_LABELS[u.role]}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tracking-widest text-[#7A6A5C] dark:text-[#ABA094]">
                      {'•'.repeat(u.pin.length || 4)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={isLastActiveAdmin}
                        title={
                          isLastActiveAdmin
                            ? 'لا يمكن تعطيل آخر مدير نشط'
                            : u.is_active
                              ? 'انقر لتعطيل الحساب'
                              : 'انقر لتفعيل الحساب'
                        }
                        onClick={() =>
                          onUpsertUser({
                            id: u.id,
                            full_name: u.full_name,
                            role: u.role,
                            is_active: !u.is_active,
                          })
                        }
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                          u.is_active
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50'
                            : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/50'
                        }`}
                      >
                        {u.is_active ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
                        {u.is_active ? 'نشط' : 'معطّل'}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          aria-label={`تعديل ${u.full_name}`}
                          className="min-h-[36px] px-3 rounded-lg bg-[#F4ECE1] dark:bg-[#2C241E] text-[#4E3C2E] dark:text-[#E5D7C7] hover:bg-[#EAE0D2] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          تعديل / PIN
                        </button>
                        {!isSelf && !isLastActiveAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            aria-label={`حذف ${u.full_name}`}
                            className="w-9 h-9 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permissions Reference Matrix */}
      <div className="rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E7DFD3] dark:border-[#2E251F] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#9A5323] dark:text-[#DF915B]" />
          <h3 className="text-sm font-extrabold text-[#211A15] dark:text-[#F3ECE4]">
            ملخص صلاحيات الأدوار
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed">
          <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B]">
            <p className="font-extrabold text-sm text-[#211A15] dark:text-[#F3ECE4] mb-1">مدير (Admin)</p>
            <p className="text-[#6A5A4C] dark:text-[#B4A698]">
              صلاحية كاملة على الكاشير، الباريستا، جميع الورديات، سجل الطلبات، التقارير، القائمة والإضافات، الإعدادات، النسخ الاحتياطي، وإدارة الموظفين.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B]">
            <p className="font-extrabold text-sm text-[#211A15] dark:text-[#F3ECE4] mb-1">كاشير (Cashier)</p>
            <p className="text-[#6A5A4C] dark:text-[#B4A698]">
              الكاشير وإصدار الفواتير، شاشة الباريستا مع تسليم الطلبات، إدارة ورديته فقط، وسجل الطلبات وإعادة الطباعة والإلغاء. بدون وصول للتقارير أو الإعدادات أو الموظفين.
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B]">
            <p className="font-extrabold text-sm text-[#211A15] dark:text-[#F3ECE4] mb-1">باريستا (Barista)</p>
            <p className="text-[#6A5A4C] dark:text-[#B4A698]">
              شاشة الباريستا (KDS) فقط بدون أي أسعار أو مدفوعات، وتحديث الحالة إلى «قيد التحضير» و«جاهز»، وطباعة تذكرة التحضير فقط.
            </p>
          </div>
        </div>
      </div>

      {/* Add / Edit Staff Modal */}
      {modalOpen && draft && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs no-print"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E5DDD1] dark:border-[#332A23] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#EDE5DA] dark:border-[#2E251F]">
              <h3 className="text-lg font-extrabold flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#9A5323] dark:text-[#DF915B]" />
                {draft.id ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-xl flex items-center justify-center text-[#6F6053] hover:bg-[#F3ECE2] dark:hover:bg-[#2C241E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-bold mb-1">اسم الموظف</label>
                <input
                  type="text"
                  required
                  value={draft.full_name}
                  onChange={(e) => setDraft({ ...draft, full_name: e.target.value })}
                  placeholder="مثال: خالد اليافعي"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">الدور الوظيفي</label>
                <select
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value as UserRole })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-semibold"
                >
                  <option value="admin">مدير (صلاحية كاملة)</option>
                  <option value="cashier">كاشير</option>
                  <option value="barista">باريستا</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-bold mb-1">
                  {draft.id ? 'رقم سري جديد PIN (اتركه فارغاً للإبقاء على الحالي)' : 'الرقم السري PIN (4-6 أرقام)'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  required={!draft.id}
                  pattern="\d{4,6}"
                  maxLength={6}
                  value={draft.pin}
                  onChange={(e) =>
                    setDraft({ ...draft, pin: e.target.value.replace(/\D/g, '').slice(0, 6) })
                  }
                  placeholder="مثال: 4545"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-mono tracking-widest"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.is_active}
                  onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })}
                  className="w-4 h-4 accent-[#B86A35]"
                />
                الحساب نشط ويُسمح له بتسجيل الدخول
              </label>
            </div>

            <div className="p-4 border-t border-[#EDE5DA] dark:border-[#2E251F] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-5 rounded-xl border border-[#DFD5C7] dark:border-[#3A3028] text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-6 rounded-xl bg-[#9A5323] dark:bg-[#B86A35] text-white text-sm font-extrabold"
              >
                حفظ الموظف
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`حذف حساب "${deleteTarget?.full_name ?? ''}"`}
        description="لن يتمكن هذا الموظف من تسجيل الدخول بعد الحذف. تبقى جميع الطلبات والورديات السابقة محفوظة."
        confirmLabel="نعم، حذف الحساب"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteUser(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
