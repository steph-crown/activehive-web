import * as yup from "yup";
import { passwordSchema } from "@/features/auth/lib/password-rules";
import { toDateKey } from "@/lib/display-datetime";
import { NIGERIA_GOVERNMENT_ID_TYPE_VALUES } from "./constants/nigeria-government-id-types";

// Step 1: Signup schema
export const signupSchema = yup.object({
  gymName: yup.string().required("Gym name is required"),
  firstName: yup.string().required("First name is required"),
  lastName: yup.string().required("Last name is required"),
  email: yup
    .string()
    .email("Please enter a valid email address")
    .required("Email is required"),
  password: passwordSchema,
  confirmPassword: yup
    .string()
    .required("Please confirm your password")
    .oneOf([yup.ref("password")], "Passwords do not match"),
});

// OTP schema
export const otpSchema = yup.object({
  otp: yup
    .string()
    .required("OTP is required")
    .length(6, "OTP must be exactly 6 digits")
    .matches(/^\d+$/, "OTP must contain only digits"),
});

// Step 2: Branding schema
export const brandingSchema = yup.object({
  primaryColor: yup.string().required("Primary color is required"),
  secondaryColor: yup.string().optional(),
  logo: yup
    .mixed<File>()
    .required("Logo is required")
    .test("fileSize", "File size must be less than 5MB", (value) => {
      if (!value) return false;
      return value.size <= 5 * 1024 * 1024;
    })
    .test("fileType", "File must be an image", (value) => {
      if (!value) return false;
      return [
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/gif",
        "image/webp",
      ].includes(value.type);
    }),
});

// Step 3: Documents schema
/** Matches the API: JPEG, PNG or PDF, up to 10 MB. */
export const DOCUMENT_MIME_TYPES = ["image/png", "image/jpeg", "application/pdf"];
export const DOCUMENT_ACCEPT = ".png,.jpg,.jpeg,.pdf";
const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
export const ADDRESS_PROOF_MAX_AGE_MONTHS = 3;
const MAX_ADDITIONAL_DOCUMENTS = 10;

export const earliestAddressProofDate = (today = new Date()) =>
  toDateKey(
    new Date(
      today.getFullYear(),
      today.getMonth() - ADDRESS_PROOF_MAX_AGE_MONTHS,
      today.getDate(),
    ),
  );

const documentFile = () =>
  yup
    .mixed<File>()
    .test(
      "fileSize",
      "File size must be 10MB or less",
      (value) => !value || value.size <= DOCUMENT_MAX_BYTES,
    )
    .test(
      "fileType",
      "File must be PNG, JPG or PDF",
      (value) => !value || DOCUMENT_MIME_TYPES.includes(value.type),
    );

export const documentsSchema = yup.object({
  companyRegNo: yup
    .string()
    .trim()
    .required("Company registration number is required"),
  governmentId: documentFile().required("Government ID is required"),
  governmentIdType: yup
    .string()
    .oneOf(NIGERIA_GOVERNMENT_ID_TYPE_VALUES, "Invalid government ID type")
    .required("Government ID type is required"),
  addressProof: documentFile().required("Address proof is required"),
  addressProofDate: yup
    .string()
    .required("Address proof date is required")
    .test(
      "not-future",
      "The date can't be in the future",
      (value) => !value || value <= toDateKey(new Date()),
    )
    .test(
      "recent",
      `Address proof must be less than ${ADDRESS_PROOF_MAX_AGE_MONTHS} months old`,
      (value) => !value || value >= earliestAddressProofDate(),
    ),
  additionalDocuments: yup
    .array()
    .of(documentFile())
    .max(MAX_ADDITIONAL_DOCUMENTS, "Add up to 10 additional documents")
    .optional(),
});

export const locationSchema = yup.object({
  locationName: yup.string().required("Location name is required"),
  address: yup.string().required("Address is required"),
  city: yup.string().required("City is required"),
  state: yup.string().required("State/Region is required"),
  country: yup
    .string()
    .oneOf(["Nigeria"], "Country must be Nigeria")
    .required("Country is required"),
  phone: yup
    .string()
    .required("Phone is required")
    .test(
      "nigeria-phone",
      "Please enter a valid Nigerian phone number",
      (value) => {
        if (!value) return false;
        // Normalize common user input like spaces/dashes.
        const normalized = value.trim().replace(/[\s()-]/g, "");
        // Accept either +234XXXXXXXXXX or 0XXXXXXXXXX (mobile-like numbers).
        return /^(?:\+234|0)[789]\d{9}$/.test(normalized);
      },
    ),
  zipCode: yup.string(),
  email: yup
    .string()
    .email("Please enter a valid email address")
    .required("Email is required"),
  isHeadquarters: yup.boolean().required("Headquarters status is required"),
  coverImageFile: yup
    .mixed<File>()
    .optional()
    .test(
      "fileSize",
      "Cover image must be less than 5MB",
      (value) => !value || value.size <= 5 * 1024 * 1024,
    )
    .test(
      "fileType",
      "Cover image must be a valid image",
      (value) =>
        !value ||
        [
          "image/png",
          "image/jpeg",
          "image/jpg",
          "image/gif",
          "image/webp",
        ].includes(value.type),
    ),
});

export const locationsSchema = yup.object({
  locations: yup
    .array()
    .of(locationSchema)
    .min(1, "At least one location is required")
    .required("Locations are required")
    .test(
      "one-headquarters",
      "One location must be set as headquarters",
      (locations) =>
        Array.isArray(locations) && locations.some((l) => l?.isHeadquarters),
    ),
});

// Type exports
export type SignupFormValues = yup.InferType<typeof signupSchema>;
export type OtpFormValues = yup.InferType<typeof otpSchema>;
export type BrandingFormValues = yup.InferType<typeof brandingSchema>;
export type DocumentsFormValues = yup.InferType<typeof documentsSchema>;
export type LocationsFormValues = yup.InferType<typeof locationsSchema>;
