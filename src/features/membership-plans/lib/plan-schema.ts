import * as yup from "yup";

export const requiredNumber = (label: string) =>
  yup
    .number()
    .transform((value, original) => (original === null ? undefined : value))
    .typeError(`${label} must be a number`)
    .required(`${label} is required`);

/** A whole number of at least 1, or empty for "no limit". */
export const optionalCount = (label: string) =>
  yup
    .number()
    .nullable()
    .defined()
    .typeError(`${label} must be a number`)
    .integer(`${label} must be a whole number`)
    .min(1, `${label} must be at least 1`);
