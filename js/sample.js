// A made-up kitchen freezer and chest freezer for the sample mode.
export const SAMPLE = {
  'frostbite.freezers': [
    { id: 'kitchen', name: 'Kitchen freezer', place: 'Top of the fridge' },
    { id: 'chest', name: 'Chest freezer', place: 'Garage, left wall' },
  ],
  'frostbite.zones': [
    { id: 'kitchen-door', name: 'Door shelves', freezer: 'kitchen', order: 1 },
    { id: 'kitchen-bin', name: 'Bottom drawer', freezer: 'kitchen', order: 2 },
    { id: 'chest-basket', name: 'Top basket', freezer: 'chest', order: 3 },
    { id: 'chest-bottom', name: 'Bottom, left', freezer: 'chest', order: 4 },
  ],
  'frostbite.items': [
    { id: 'i1', name: 'Chicken thighs', zone: 'chest-basket', qty: 3, added: '2026-01-14', cat: 'pieces' },
    { id: 'i2', name: 'Ground beef, 1 lb', zone: 'chest-basket', qty: 2, added: '2026-08-02', cat: 'ground' },
    { id: 'i3', name: 'Turkey chili', zone: 'chest-bottom', qty: 2, added: '2026-07-20', cat: 'soup', note: 'Quart containers' },
    { id: 'i4', name: 'Pork shoulder', zone: 'chest-bottom', qty: 1, added: '2026-05-01', cat: 'steak' },
    { id: 'i5', name: 'Salmon fillets', zone: 'kitchen-bin', qty: 4, added: '2026-10-10', cat: 'fattyfish' },
    { id: 'i6', name: 'Frozen peas', zone: 'kitchen-door', qty: 1, added: '2026-11-01', cat: 'other' },
    { id: 'i7', name: 'Pizza dough', zone: 'kitchen-door', qty: 2, added: '2026-11-20', cat: 'other' },
  ],
};
