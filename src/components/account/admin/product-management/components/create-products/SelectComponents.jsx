import React from 'react';
import Image from 'next/image';
import { FaPlus, FaSearch, FaTimes, FaTrash } from 'react-icons/fa';
import Modal from '@/components/account/admin/ui/Modal';

/*
  Components of one product, in one scrolling list (full screen on phones, a panel from sm up):
    1. search the materials and packaging, tap one to add it as a component;
    2. each component card: a title (e.g. "Drink"), optional or not, its quantity, and any
       alternatives the customer can pick instead, each with an extra price per price band.
  Data shape (unchanged): product.components = [{ categoryName, isOptional,
    materialChoices: [{ material, quantity, additionalPrice: [{ band, price }] }] }]
*/

const TYPES = [
  { key: 'all', label: 'All' },
  { key: 'raw-material', label: 'Materials' },
  { key: 'packaging', label: 'Packaging' },
];

const matches = (mat, search) =>
  !search || mat.name?.toLowerCase().includes(search.trim().toLowerCase());

// A search box with tappable results. exclude: material ids not offered (already chosen).
const MaterialPicker = ({
  materials,
  onPick,
  exclude = [],
  placeholder,
  autoFocus = false,
  withTypes = false,
}) => {
  const [search, setSearch] = React.useState('');
  const [type, setType] = React.useState('all');
  const results = materials
    .filter((m) => !exclude.includes(m._id))
    .filter((m) => type === 'all' || m.materialType === type)
    .filter((m) => matches(m, search));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 h-11 rounded-lg border border-gray-border bg-white px-3 focus-within:border-brand-blue">
        <FaSearch className="text-text-gray shrink-0" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="w-full bg-transparent outline-none text-text-black"
        />
        {search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearch('')}
            className="text-text-gray p-1"
          >
            <FaTimes />
          </button>
        )}
      </div>
      {withTypes && (
        <div className="flex gap-1" role="group" aria-label="Material type">
          {TYPES.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setType(t.key)}
              aria-pressed={type === t.key}
              className={`px-3 py-1.5 rounded-full text-sm border ${
                type === t.key
                  ? 'bg-brand-blue text-white border-brand-blue'
                  : 'border-gray-border text-text-gray hover:bg-gray-shadow10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <ul className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
        {results.map((mat) => (
          <li key={mat._id}>
            <button
              type="button"
              onClick={() => onPick(mat)}
              className="flex items-center gap-1 rounded-full border border-gray-border px-3 py-1.5 text-sm text-text-black hover:border-brand-blue hover:bg-blue-shadow10"
            >
              <FaPlus className="text-[10px] text-brand-blue" />
              {mat.name}
              {mat.materialType === 'packaging' && (
                <span className="text-[10px] text-text-gray">packaging</span>
              )}
            </button>
          </li>
        ))}
        {results.length === 0 && (
          <li className="text-sm text-text-gray py-1">
            {materials.length === 0
              ? 'No materials yet. Create them in Material management first.'
              : 'No match. Try another name.'}
          </li>
        )}
      </ul>
    </div>
  );
};

const SelectComponents = ({
  products,
  setProducts,
  productIndex,
  materials,
  closeComponentsDropdown,
  bands,
}) => {
  const [addingAltTo, setAddingAltTo] = React.useState(null); // component index
  const listEndRef = React.useRef(null);

  const safeMaterials = React.useMemo(
    () => (Array.isArray(materials) ? materials : []),
    [materials]
  );
  const materialById = React.useMemo(
    () => new Map(safeMaterials.map((m) => [m._id, m])),
    [safeMaterials]
  );
  const product = products[productIndex] || {};
  const components = product.components || [];
  const validBands = (bands || []).filter((b) => b !== null);

  const defaultPrices = () => validBands.map((band) => ({ band, price: 0 }));

  // every change goes through here: a deep copy of this product's components
  const updateComponents = (change) =>
    setProducts((prev) => {
      const updated = JSON.parse(JSON.stringify(prev));
      const p = updated[productIndex];
      p.components = change(p.components || []);
      return updated;
    });

  const usedMaterialIds = components.flatMap((c) =>
    c.materialChoices.map((mc) => mc.material)
  );

  const addComponent = (material) => {
    updateComponents((comps) => [
      ...comps,
      {
        categoryName: material.materialType === 'packaging' ? 'Packaging' : '',
        isOptional: false,
        materialChoices: [
          {
            material: material._id,
            quantity: 1,
            additionalPrice: defaultPrices(),
          },
        ],
      },
    ]);
    setTimeout(
      () =>
        listEndRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'end',
        }),
      50
    );
  };

  const addAlternative = (compIndex, material) => {
    updateComponents((comps) => {
      const comp = comps[compIndex];
      if (
        comp &&
        !comp.materialChoices.some((mc) => mc.material === material._id)
      ) {
        comp.materialChoices.push({
          material: material._id,
          quantity: 1,
          additionalPrice: defaultPrices(),
        });
      }
      return comps;
    });
    setAddingAltTo(null);
  };

  const setComponentField = (compIndex, field, value) =>
    updateComponents((comps) => {
      comps[compIndex][field] = value;
      return comps;
    });

  const setChoiceQuantity = (compIndex, choiceIndex, value) =>
    updateComponents((comps) => {
      comps[compIndex].materialChoices[choiceIndex].quantity =
        value === '' ? '' : Math.max(0, parseFloat(value) || 0);
      return comps;
    });

  // extra price of an alternative in one band (added if the band is missing on older data)
  const setChoicePrice = (compIndex, choiceIndex, band, value) =>
    updateComponents((comps) => {
      const choice = comps[compIndex].materialChoices[choiceIndex];
      choice.additionalPrice = choice.additionalPrice || [];
      const price = value === '' ? '' : Math.max(0, parseFloat(value) || 0);
      const entry = choice.additionalPrice.find((p) => p.band === band);
      if (entry) entry.price = price;
      else choice.additionalPrice.push({ band, price });
      return comps;
    });

  const removeChoice = (compIndex, choiceIndex) =>
    updateComponents((comps) =>
      comps
        .map((c, i) =>
          i === compIndex
            ? {
                ...c,
                materialChoices: c.materialChoices.filter(
                  (_, j) => j !== choiceIndex
                ),
              }
            : c
        )
        .filter((c) => c.materialChoices.length > 0)
    );

  const removeComponent = (compIndex) =>
    updateComponents((comps) => comps.filter((_, i) => i !== compIndex));

  return (
    <Modal
      size="lg"
      label="Product components"
      onClose={closeComponentsDropdown}
      panelClass="sm:w-[42rem] text-text-black"
    >
      {/* header */}
      <div className="sticky top-0 z-10 bg-white border-b border-gray-border px-4 py-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold leading-tight">Components</h2>
          <p className="text-sm text-text-gray leading-snug truncate">
            What {product.name ? `"${product.name}"` : 'this product'} is made
            of
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={closeComponentsDropdown}
          className="p-2 -mr-2 text-text-gray hover:text-text-black"
        >
          <FaTimes />
        </button>
      </div>

      <div className="px-4 py-4 flex flex-col gap-5">
        {/* 1. add */}
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Add a component</h3>
          <MaterialPicker
            materials={safeMaterials}
            exclude={usedMaterialIds}
            onPick={addComponent}
            placeholder="Search materials and packaging"
            withTypes
          />
        </section>

        {/* 2. the components */}
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">
            {components.length
              ? `${components.length} component${components.length === 1 ? '' : 's'}`
              : 'No components yet'}
          </h3>
          {components.length === 0 && (
            <p className="text-sm text-text-gray rounded-lg border border-dashed border-gray-border p-4 text-center">
              Tap a material above to add it. Every product needs at least one
              component, so stock can be taken off when it is sold.
            </p>
          )}

          {components.map((comp, compIdx) => {
            const hasAlternatives = comp.materialChoices.length > 1;
            return (
              <article
                key={compIdx}
                className="rounded-xl border border-gray-border bg-white shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 border-b border-gray-border">
                  <input
                    type="text"
                    value={comp.categoryName || ''}
                    onChange={(e) =>
                      setComponentField(compIdx, 'categoryName', e.target.value)
                    }
                    placeholder="Title, e.g. Drink or Bread"
                    aria-label="Component title"
                    className="flex-1 min-w-0 h-10 rounded-md border border-gray-border px-3 font-semibold"
                  />
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={comp.isOptional ?? false}
                        onChange={() =>
                          setComponentField(
                            compIdx,
                            'isOptional',
                            !(comp.isOptional ?? false)
                          )
                        }
                        className="h-5 w-5 accent-brand-blue"
                      />
                      Optional
                    </label>
                    <button
                      type="button"
                      onClick={() => removeComponent(compIdx)}
                      aria-label="Remove component"
                      title="Remove component"
                      className="p-2 text-error hover:bg-red-50 rounded-md"
                    >
                      <FaTrash />
                    </button>
                  </div>
                </div>
                {comp.isOptional && (
                  <p className="px-3 pt-2 text-xs text-text-gray">
                    Customers can leave this out.
                  </p>
                )}

                {/* the choices: the material, then its alternatives */}
                <ul className="flex flex-col divide-y divide-gray-border">
                  {comp.materialChoices.map((mc, choiceIdx) => {
                    const mat = materialById.get(mc.material);
                    return (
                      <li
                        key={`${mc.material}-${choiceIdx}`}
                        className="p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center gap-3">
                          <Image
                            src={mat?.imageURL || '/assets/edit-material.png'}
                            alt=""
                            width={36}
                            height={36}
                            className="rounded-full h-9 w-9 object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-medium leading-tight break-words">
                              {mat?.name || 'Material no longer available'}
                            </p>
                            {hasAlternatives && (
                              <p className="text-xs text-text-gray leading-tight">
                                {choiceIdx === 0
                                  ? 'Default choice'
                                  : 'Alternative'}
                              </p>
                            )}
                          </div>
                          <label className="flex items-center gap-1 text-sm shrink-0">
                            <span className="sr-only">Quantity</span>
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              value={mc.quantity ?? ''}
                              onChange={(e) =>
                                setChoiceQuantity(
                                  compIdx,
                                  choiceIdx,
                                  e.target.value
                                )
                              }
                              className="w-16 h-9 rounded-md border border-gray-border text-center"
                            />
                            <span className="text-text-gray max-w-[4rem] truncate">
                              {mat?.unitOfMeasurement?.name || ''}
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => removeChoice(compIdx, choiceIdx)}
                            aria-label={`Remove ${mat?.name || 'material'}`}
                            className="p-2 text-text-gray hover:text-error shrink-0"
                          >
                            <FaTimes />
                          </button>
                        </div>

                        {/* extra price per band, once there is something to choose between */}
                        {hasAlternatives && validBands.length > 0 && (
                          <div className="ml-12 flex flex-col gap-1">
                            <span className="text-xs text-text-gray">
                              Extra charge when chosen
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                              {validBands.map((band) => {
                                const value = mc.additionalPrice?.find(
                                  (p) => p.band === band
                                )?.price;
                                return (
                                  <label
                                    key={band}
                                    className="flex flex-col text-xs"
                                  >
                                    <span className="text-text-gray truncate">
                                      {band}
                                    </span>
                                    <input
                                      type="number"
                                      inputMode="decimal"
                                      min={0}
                                      value={value ?? ''}
                                      placeholder="0"
                                      onChange={(e) =>
                                        setChoicePrice(
                                          compIdx,
                                          choiceIdx,
                                          band,
                                          e.target.value
                                        )
                                      }
                                      className="h-9 rounded-md border border-gray-border px-2 text-sm"
                                    />
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {/* alternatives */}
                <div className="p-3 border-t border-gray-border">
                  {addingAltTo === compIdx ? (
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold">
                          Add an alternative to{' '}
                          {comp.categoryName || 'this component'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setAddingAltTo(null)}
                          className="text-sm text-text-gray hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                      <MaterialPicker
                        materials={safeMaterials}
                        exclude={comp.materialChoices.map((mc) => mc.material)}
                        onPick={(mat) => addAlternative(compIdx, mat)}
                        placeholder="Search for the alternative"
                        autoFocus
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingAltTo(compIdx)}
                      className="flex items-center gap-2 text-sm text-brand-blue hover:underline"
                    >
                      <FaPlus className="text-xs" />
                      {hasAlternatives
                        ? 'Add another alternative'
                        : 'Let customers swap this for something else'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          <div ref={listEndRef} />
        </section>
      </div>

      {/* footer */}
      <div className="sticky bottom-0 bg-white border-t border-gray-border px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-end">
        <button
          type="button"
          onClick={closeComponentsDropdown}
          className="h-11 px-6 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1"
        >
          Done
        </button>
      </div>
    </Modal>
  );
};

export default SelectComponents;
