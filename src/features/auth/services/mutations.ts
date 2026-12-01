import { useMutation } from "@tanstack/react-query";
import { authApi } from "./api";
import type {
  AuthCredentials,
  AuthResponse,
  ForgotPasswordPayload,
  InvitedAccountType,
  ResetPasswordPayload,
  SetupPasswordPayload,
} from "../types";

export const useLoginMutation = () =>
  useMutation<AuthResponse, Error, AuthCredentials>({
    mutationFn: async (payload) => authApi.login(payload),
  });

export const useForgotPasswordMutation = () =>
  useMutation<unknown, Error, ForgotPasswordPayload>({
    mutationFn: async (payload) => authApi.forgotPassword(payload),
  });

export const useResetPasswordMutation = () =>
  useMutation<unknown, Error, ResetPasswordPayload>({
    mutationFn: async (payload) => authApi.resetPassword(payload),
  });

export const useSetupPasswordMutation = (accountType: InvitedAccountType) =>
  useMutation<{ message: string }, Error, SetupPasswordPayload>({
    mutationFn: (payload) => authApi.setupPassword(accountType, payload),
  });
