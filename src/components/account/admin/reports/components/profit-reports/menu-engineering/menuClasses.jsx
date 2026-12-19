/*
  Menu Engineering's four groups (controllers/menuEngineeringController.js): sells well (popular:
  its share of its group's units >= 70% of an equal share) and earns well (profitable: margin per
  unit >= the group's average). Each has its own color and marker shape, so a group never relies on
  color alone (the palette passes the dataviz validator; the closest pair, under deuteranopia, is
  told apart by shape and name).
*/
export const CLASS_ORDER = ['star', 'puzzle', 'workhorse', 'dog'];

export const CLASS_STYLE = {
  star: {
    label: 'Star',
    plural: 'Stars',
    color: '#16A34A',
    symbol: '★',
    shape: 'star',
    what: 'sells well, earns well',
    action: 'Keep it as it is, and give it the best spot on the menu.',
  },
  puzzle: {
    label: 'Puzzle',
    plural: 'Puzzles',
    color: '#2563EB',
    symbol: '◆',
    shape: 'diamond',
    what: 'earns well, sells little',
    action:
      'Promote it: a better place on the menu, a new name, staff suggesting it.',
  },
  workhorse: {
    label: 'Workhorse',
    plural: 'Workhorses',
    color: '#D97706',
    symbol: '■',
    shape: 'square',
    what: 'sells well, earns little',
    action:
      'Raise the price a little, or make it cheaper to produce (recipe, portion, supplier).',
  },
  dog: {
    label: 'Dog',
    plural: 'Dogs',
    color: '#DB2777',
    symbol: '▲',
    shape: 'triangle',
    what: 'sells little, earns little',
    action: 'Rethink it (price, recipe) or take it off the menu.',
  },
};

// the group a product would be in with this margin (how well it sells stays as it is)
export const classOf = (popular, margin, marginCut) => {
  const profitable = margin >= marginCut - 1e-9;
  if (popular) return profitable ? 'star' : 'workhorse';
  return profitable ? 'puzzle' : 'dog';
};
