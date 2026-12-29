export const rules = [
  {
    label: "12 to 128 characters",

    test: (value: string) =>
      value.length >= 12 &&
      value.length <= 128,
  },

  {
    label: "At least one uppercase letter",

    test: (value: string) =>
      /\p{Lu}/u.test(value),
  },

  {
    label: "At least one number or symbol",

    test: (value: string) =>
      /[\p{N}\p{S}\p{P}]/u.test(value),
  },
];

export function validPassword(
  value: string,
) {
  return rules.every((rule) =>
    rule.test(value),
  );
}