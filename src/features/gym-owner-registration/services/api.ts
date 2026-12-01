import { apiClient } from "@/lib/api-client";
import type {
  BrandingPayload,
  CompleteRegistrationPayload,
  DocumentsPayload,
  GenericMessageResponse,
  LocationsPayload,
  MySessionResponse,
  ResendVerificationPayload,
  SessionStatusResponse,
  StepOnePayload,
  StepOneResponse,
  VerifyEmailPayload,
  VerifyEmailResponse,
} from "../types";

const basePath = "/api/gym-owner-registration";

export const gymOwnerRegistrationApi = {
  stepOne: (payload: StepOnePayload) =>
    apiClient.post<StepOneResponse>(`${basePath}/step-1`, payload),

  verifyEmail: (payload: VerifyEmailPayload) =>
    apiClient.post<VerifyEmailResponse>(`${basePath}/verify-email`, payload),

  resendVerification: (payload: ResendVerificationPayload) =>
    apiClient.post<GenericMessageResponse>(
      `${basePath}/resend-verification`,
      payload
    ),

  getSessionStatus: (sessionId: string) =>
    apiClient.get<SessionStatusResponse>(
      `${basePath}/session/${sessionId}/status`
    ),

  stepTwo: ({ sessionId, primaryColor, secondaryColor, logo }: BrandingPayload) => {
    const formData = new FormData();
    formData.append("sessionId", sessionId);
    formData.append("primaryColor", primaryColor);
    if (secondaryColor) {
      formData.append("secondaryColor", secondaryColor);
    }
    formData.append("logo", logo);

    return apiClient.post<GenericMessageResponse>(
      `${basePath}/step-2`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
  },

  stepThree: ({
    sessionId,
    companyRegNo,
    governmentId,
    governmentIdType,
    addressProof,
    addressProofDate,
    additionalDocuments,
  }: DocumentsPayload) => {
    const formData = new FormData();
    formData.append("sessionId", sessionId);
    formData.append("companyRegNo", companyRegNo);
    formData.append("governmentId", governmentId);
    formData.append("governmentIdType", governmentIdType);
    formData.append("addressProof", addressProof);
    formData.append("addressProofDate", addressProofDate);

    additionalDocuments?.forEach((file) => {
      formData.append("additionalDocuments", file);
    });

    return apiClient.post<GenericMessageResponse>(
      `${basePath}/step-3`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
  },

  stepFour: (payload: LocationsPayload) =>
    apiClient.post<GenericMessageResponse>(`${basePath}/step-4`, payload),

  stepSix: (payload: CompleteRegistrationPayload) =>
    apiClient.post<GenericMessageResponse>(`${basePath}/step-6`, payload),

  getMySession: () =>
    apiClient.get<MySessionResponse>(`${basePath}/my-session`),

  getMySessionStatus: () =>
    apiClient.get<SessionStatusResponse>(`${basePath}/my-session/status`),

  resubmit: (sessionId: string) =>
    apiClient.post<GenericMessageResponse>(`${basePath}/resubmit/${sessionId}`),
};
