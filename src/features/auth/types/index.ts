import type { AuthUser } from "@/store/auth.store";

export type AuthCredentials = {
  email: string;
  password: string;
};

export type OtpPayload = {
  code: string;
};

export type AuthResponse = {
  token?: string;
  access_token?: string;
  accessToken?: string;
  refreshToken?: string;
  user?: AuthUser;
  data?: {
    token?: string;
    access_token?: string;
    accessToken?: string;
    refreshToken?: string;
    user?: AuthUser;
  };
  message?: string;
};

export type ForgotPasswordPayload = {
  email: string;
};

export type ResetPasswordPayload = {
  token: string;
  newPassword: string;
  confirmPassword: string;
};

export type InvitedAccountType = "staff" | "trainer" | "member";

export type SetupPasswordPayload = {
  token: string;
  password: string;
  confirmPassword: string;
};
