import * as yup from "yup";

/** One password rule for every screen; matches the API's strictest check. */
export const passwordSchema = yup
  .string()
  .required("Password is required")
  .min(8, "Password must be at least 8 characters")
  .matches(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    "Use at least one uppercase letter, one lowercase letter and one number",
  );
