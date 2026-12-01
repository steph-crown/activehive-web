import * as yup from "yup";
import { toDateKey } from "@/lib/display-datetime";

const requiredWhenFilling = (message: string) =>
  yup
    .string()
    .defined()
    .when("profileOption", {
      is: "fill",
      then: (schema) => schema.trim().required(message),
    });

export const FITNESS_GOALS = [
  "Weight Loss",
  "Muscle Gain",
  "General Fitness",
  "Flexibility",
  "Endurance",
  "Strength Training",
] as const;

export const addMemberSchema = yup.object({
  firstName: yup.string().trim().required("First name is required"),
  lastName: yup.string().trim().required("Last name is required"),
  email: yup
    .string()
    .trim()
    .email("Enter a valid email address")
    .required("Email is required"),
  phoneNumber: yup
    .string()
    .defined()
    .matches(/^(\+?[\d\s()-]{7,20})?$/, "Enter a valid phone number"),
  dateOfBirth: yup
    .string()
    .defined()
    .test(
      "past",
      "Date of birth must be in the past",
      (value) => !value || value < toDateKey(new Date()),
    ),
  gender: yup.string().defined(),
  address: yup.string().defined(),
  locationId: yup.string().required("Assigned branch is required"),
  trainerId: yup.string().defined(),
  membershipPlanId: yup.string().required("Membership plan is required"),
  startDate: yup.string().required("Start date is required"),
  promoCode: yup.string().defined(),
  paymentMethod: yup
    .mixed<"online" | "offline">()
    .oneOf(["online", "offline"])
    .required(),
  paymentNotes: yup.string().defined(),
  // Profile & Compliance. The API can't store any of these yet.
  profileOption: yup
    .mixed<"fill" | "invite">()
    .oneOf(["fill", "invite"])
    .required(),
  emergencyContactName: requiredWhenFilling("Contact name is required"),
  emergencyContactRelationship: requiredWhenFilling("Relationship is required"),
  emergencyContactPhone: yup
    .string()
    .defined()
    .when("profileOption", {
      is: "fill",
      then: (schema) =>
        schema
          .trim()
          .required("Phone is required")
          .matches(/^\+?[\d\s()-]{7,20}$/, "Enter a valid phone number"),
    }),
  fitnessGoals: yup.array(yup.string().defined()).defined(),
  medicalConditions: yup.string().defined(),
  injuries: yup.string().defined(),
  allergies: yup.string().defined(),
  termsAccepted: yup
    .boolean()
    .defined()
    .when("profileOption", {
      is: "fill",
      then: (schema) =>
        schema.oneOf([true], "Confirm the member has accepted the terms"),
    }),
});

export type AddMemberValues = yup.InferType<typeof addMemberSchema>;
