import * as yup from "yup";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_GALLERY_IMAGES = 10;

const required = (label: string) => yup.string().trim().required(`${label} is required.`);

export const basicInfoSchema = yup.object({
  locationName: required("Location name"),
  address: required("Address"),
  country: required("Country"),
  state: required("State"),
  city: required("City"),
  zipCode: yup
    .string()
    .defined()
    .matches(/^[A-Za-z0-9 -]{0,12}$/, "Enter a valid postal code."),
  phone: required("Phone").matches(
    /^\+?[\d\s()-]{7,20}$/,
    "Enter a valid phone number.",
  ),
  email: required("Email").email("Enter a valid email address."),
  coverImage: yup
    .mixed<File>()
    .nullable()
    .test(
      "image",
      "The cover must be an image of 10MB or less.",
      (file) =>
        !file || (file.type.startsWith("image/") && file.size <= MAX_IMAGE_BYTES),
    ),
});

export const paymentSchema = yup.object({
  paymentAccount: yup.object({
    bankName: required("Bank"),
    bankCode: required("Bank"),
    accountNumber: required("Account number").matches(
      /^\d{10}$/,
      "Account number must be 10 digits.",
    ),
    accountName: yup
      .string()
      .trim()
      .required(
        "We couldn't confirm the account name. Check the bank and account number.",
      ),
  }),
});
