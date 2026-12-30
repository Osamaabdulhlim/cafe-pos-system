import { useMemo, useState } from 'react';
import { X, Plus, Minus, Check } from 'lucide-react';
import { CartModifierSelection, ModifierGroupWithOptions, Product } from '../types/pos';
import { formatYer } from '../utils/format';
import { ProductImage } from './ProductImage';

interface ModifierModalProps {
  product: Product;
  groups: ModifierGroupWithOptions[];
  onClose: () => void;
  onConfirm: (payload: {
    modifiers: CartModifierSelection[];
    quantity: number;
    notes: string;
  }) => void;
}

export function ModifierModal({ product, groups, onClose, onConfirm }: ModifierModalProps) {
  // Pre-select the first available option for single-select required groups to speed up cashier workflow
  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, string[]>>(() => {
    const initial: Record<string, string[]> = {};
    for (const g of groups) {
      if (g.is_required) {
        const firstAvail = g.modifiers.find((m) => m.is_available);
        initial[g.id] = firstAvail ? [firstAvail.id] : [];
      } else {
        initial[g.id] = [];
      }
    }
    return initial;
  });

  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  const handleToggle = (group: ModifierGroupWithOptions, modifierId: string) => {
    setSelectedByGroup((prev) => {
      const current = prev[group.id] ?? [];
      if (group.max_select === 1) {
        if (current.includes(modifierId)) {
          return group.is_required ? prev : { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [modifierId] };
      }
      if (current.includes(modifierId)) {
        return { ...prev, [group.id]: current.filter((id) => id !== modifierId) };
      }
      if (current.length >= group.max_select) {
        return prev;
      }
      return { ...prev, [group.id]: [...current, modifierId] };
    });
  };

  const selectedModifiers = useMemo<CartModifierSelection[]>(() => {
    const result: CartModifierSelection[] = [];
    for (const g of groups) {
      const ids = selectedByGroup[g.id] ?? [];
      for (const id of ids) {
        const m = g.modifiers.find((opt) => opt.id === id);
        if (m) {
          result.push({
            modifier_id: m.id,
            group_id: g.id,
            modifier_name: m.name,
            price_delta: m.price_delta,
          });
        }
      }
    }
    return result;
  }, [groups, selectedByGroup]);

  const missingRequiredGroup = groups.find(
    (g) => g.is_required && (selectedByGroup[g.id]?.length ?? 0) === 0
  );

  const unitTotal =
    product.price + selectedModifiers.reduce((sum, m) => sum + m.price_delta, 0);
  const lineTotal = unitTotal * quantity;

  const handleSubmit = () => {
    if (missingRequiredGroup) return;
    onConfirm({ modifiers: selectedModifiers, quantity, notes: notes.trim() });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`تخصيص ${product.name}`}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E1916] border border-[#E5DDD1] dark:border-[#332A23] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-4 p-4 sm:p-5 border-b border-[#EDE5DA] dark:border-[#2E251F]">
          <ProductImage
            src={product.image_url}
            alt={product.name}
            className="w-16 h-16 rounded-xl shrink-0"
          />
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-extrabold text-[#211A15] dark:text-[#F3ECE4] truncate">
              {product.name}
            </h3>
            <p className="text-sm font-semibold text-[#9A5323] dark:text-[#DF915B] tabular-nums">
              السعر الأساسي: {formatYer(product.price)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#6F6053] hover:bg-[#F3ECE2] dark:hover:bg-[#2C241E] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modifier Groups */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-6">
          {groups.map((group) => {
            const selectedIds = selectedByGroup[group.id] ?? [];
            const isMissing = group.is_required && selectedIds.length === 0;
            const atLimit = group.max_select > 1 && selectedIds.length >= group.max_select;

            return (
              <section key={group.id}>
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <h4 className="text-sm font-bold text-[#211A15] dark:text-[#F3ECE4]">
                    {group.name}
                  </h4>
                  <span
                    className={`text-xs font-semibold ${
                      isMissing
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-[#7A6B5E] dark:text-[#A99B8E]'
                    }`}
                  >
                    {group.is_required ? 'مطلوب' : 'اختياري'}
                    {' · '}
                    {group.max_select === 1
                      ? 'خيار واحد'
                      : `حتى ${group.max_select} خيارات (${selectedIds.length}/${group.max_select})`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {group.modifiers.map((mod) => {
                    const isSelected = selectedIds.includes(mod.id);
                    const disabled = !mod.is_available || (!isSelected && atLimit);

                    return (
                      <button
                        key={mod.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleToggle(group, mod.id)}
                        className={`min-h-[52px] px-3.5 py-2.5 rounded-xl border text-right flex items-center justify-between gap-2 transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'bg-[#2A1F18] dark:bg-[#B86A35] border-[#2A1F18] dark:border-[#B86A35] text-white'
                            : disabled
                              ? 'bg-[#F5F0EA] dark:bg-[#231D19] border-[#E7DFD3] dark:border-[#2F2721] text-[#A29589] cursor-not-allowed opacity-60'
                              : 'bg-[#FAF8F4] dark:bg-[#26201B] border-[#E3D9CA] dark:border-[#382E26] text-[#2B2119] dark:text-[#EFE6DC] hover:border-[#B86A35]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-4 h-4 rounded-${group.max_select === 1 ? 'full' : 'md'} border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'border-white bg-white/20'
                                : 'border-[#BDB0A2] dark:border-[#5D4F43]'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                          </span>
                          <span className="text-sm font-semibold truncate">{mod.name}</span>
                        </div>
                        {mod.price_delta !== 0 && (
                          <span
                            className={`text-xs font-mono tabular-nums shrink-0 ${
                              isSelected
                                ? 'text-[#F5D6BA]'
                                : 'text-[#9A5323] dark:text-[#DF915B]'
                            }`}
                          >
                            {mod.price_delta > 0 ? `+${mod.price_delta}` : mod.price_delta}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Item Note */}
          <section>
            <label
              htmlFor="modifier-item-note"
              className="block text-sm font-bold text-[#211A15] dark:text-[#F3ECE4] mb-2"
            >
              ملاحظة خاصة بالباريستا (اختياري)
            </label>
            <input
              id="modifier-item-note"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: ثلج قليل، رغوة إضافية، ساخن جداً..."
              className="w-full min-h-[46px] px-4 rounded-xl bg-[#FAF8F4] dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] text-sm text-[#211A15] dark:text-[#F3ECE4] placeholder:text-[#9C8D7E] focus:outline-none focus:border-[#B86A35]"
            />
          </section>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-[#EDE5DA] dark:border-[#2E251F] bg-[#FAF8F4] dark:bg-[#191512] flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#26201B] border border-[#DFD5C7] dark:border-[#3A3028] shrink-0">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="إنقاص الكمية"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-[#3D3026] dark:text-[#E9DFD4] hover:bg-[#F3ECE2] dark:hover:bg-[#342B24] transition-colors"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-9 text-center text-base font-extrabold tabular-nums text-[#211A15] dark:text-[#F3ECE4]">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="زيادة الكمية"
              className="w-10 h-10 rounded-lg flex items-center justify-center text-[#3D3026] dark:text-[#E9DFD4] hover:bg-[#F3ECE2] dark:hover:bg-[#342B24] transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={Boolean(missingRequiredGroup)}
            onClick={handleSubmit}
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#9A5323] hover:bg-[#82441B] dark:bg-[#B86A35] dark:hover:bg-[#C97942] disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-sm sm:text-base flex items-center justify-between gap-2 transition-colors active:scale-[0.99]"
          >
            <span>
              {missingRequiredGroup ? `اختر ${missingRequiredGroup.name}` : 'إضافة إلى الطلب'}
            </span>
            <span className="font-mono tabular-nums">{formatYer(lineTotal)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
