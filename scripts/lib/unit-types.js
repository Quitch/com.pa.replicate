"use strict";
// Evaluates a unit-type expression the way the game does: brackets first, then & and -
// from left to right, then |.
function tokens(expression) {
  return expression.match(/[()&|-]|[A-Za-z0-9_]+/g) || [];
}

function parse(expression) {
  const list = tokens(expression);
  let at = 0;
  const atom = () => {
    const token = list[at++];
    if (token === "(") {
      const inner = union();
      if (list[at++] !== ")") {
        throw new Error("unbalanced brackets in " + expression);
      }
      return inner;
    }
    if (!token || !/^\w+$/.test(token)) {
      throw new Error("unexpected " + token + " in " + expression);
    }
    return (types) => types.has(token);
  };
  const chain = () => {
    let left = atom();
    while (list[at] === "&" || list[at] === "-") {
      const operator = list[at++];
      const before = left;
      const right = atom();
      left =
        operator === "&"
          ? (types) => before(types) && right(types)
          : (types) => before(types) && !right(types);
    }
    return left;
  };
  const union = () => {
    let left = chain();
    while (list[at] === "|") {
      at++;
      const before = left;
      const right = chain();
      left = (types) => before(types) || right(types);
    }
    return left;
  };
  const matcher = union();
  if (at !== list.length) {
    throw new Error("unexpected " + list[at] + " in " + expression);
  }
  return matcher;
}

// unitTypes: the unit's unit_types list, with or without the UNITTYPE_ prefix.
function matches(expression, unitTypes) {
  return parse(expression)(
    new Set(unitTypes.map((type) => type.replace(/^UNITTYPE_/, "")))
  );
}

module.exports = { matches };
