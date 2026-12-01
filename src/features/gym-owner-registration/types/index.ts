export type StepOnePayload = {
  gymName: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type StepOneResponse = {
  sessionId: string;
  message: string;
  emailSent: boolean;
};

export type VerifyEmailPayload = {
  email: string;
  otp: string;
  /** From step 1; binds the code to this sign-up attempt. */
  sessionId: string;
};

export type VerifyEmailResponse = {
  message: string;
  sessionId: string;
  verified: boolean;
};

export type ResendVerificationPayload = {
  email: string;
};

export type SessionStatusResponse = {
  sessionId: string;
  currentStep: number;
  emailVerified: boolean;
  completed: boolean;
  stepsCompleted: {
    step1: boolean;
    step2: boolean;
    step3: boolean;
    step4: boolean;
    step5: boolean;
    step6: boolean;
  };
};

export type MySessionResponse = {
  sessionId: string;
  email: string;
  gymName: string;
  completed: boolean;
};

export type BrandingPayload = {
  sessionId: string;
  primaryColor: string;
  secondaryColor?: string;
  logo: File;
};

export type DocumentsPayload = {
  sessionId: string;
  companyRegNo: string;
  governmentId: File;
  governmentIdType: string;
  addressProof: File;
  addressProofDate: string;
  additionalDocuments?: File[];
};

export type LocationPayload = {
  locationName: string;
  address: string;
  city: string;
  state: string;
  /** Omitted from onboarding UI; sent empty for API compatibility. */
  zipCode: string;
  country: string;
  phone: string;
  email: string;
  isHeadquarters: boolean;
  coverImage?: string;
};

export type LocationsPayload = {
  sessionId: string;
  hasMultipleLocations: boolean;
  locations: LocationPayload[];
};

export type CompleteRegistrationPayload = {
  sessionId: string;
};

export type GenericMessageResponse = {
  message: string;
};
