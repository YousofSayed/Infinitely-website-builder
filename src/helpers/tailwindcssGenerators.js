export function generateTailwindColorClasses(prop, color) {
  const starter = 50;
  const classReturner = (prop, color, number) => `${prop}-${color}-${number}`;
  return [classReturner(prop, color, starter)].concat(
    Array.from({ length: 9 }, (_, index) =>
      classReturner(prop, color, (index + 1) * 100),
    ),
  ).concat(classReturner(prop , color , 950));
  
}
