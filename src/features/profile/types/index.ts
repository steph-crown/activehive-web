export type UserProfile = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  dateOfBirth: string | null;
  profileImage: string | null;
  role: string;
  status: string;
  isEmailVerified: boolean;
  bio: string | null;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  } | null;
  onboardingCompleted: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProfileAddress = {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

/** `null` or `""` clears a field; omitted fields are left unchanged. */
export type UpdateProfilePayload = {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  dateOfBirth?: string | null;
  bio?: string;
  profileImage?: string;
  address?: ProfileAddress;
};

export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
  /** Keeps this session signed in while the API revokes the others. */
  currentRefreshToken?: string;
};
