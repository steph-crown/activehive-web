import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { isDashboardRole } from "@/features/access/lib/permissions";
import { authApi } from "../../services/api";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useToast } from "@/hooks/use-toast";
import { useLoginMutation } from "../../services";
import { useAuthStore } from "@/store";
import type { AuthResponse } from "../../types";
import { Eye, EyeOff } from "lucide-react";

const loginSchema = yup.object({
  email: yup
    .string()
    .email("Please enter a valid email address")
    .required("Email is required"),
  password: yup.string().required("Password is required"),
});

type LoginFormValues = yup.InferType<typeof loginSchema>;

const resolveSession = (response: AuthResponse) => {
  const token =
    response.token ??
    response.access_token ??
    response.accessToken ??
    response.data?.token ??
    response.data?.access_token ??
    response.data?.accessToken;

  const refreshToken = response.refreshToken ?? response.data?.refreshToken;
  const user = response.user ?? response.data?.user;

  if (!token || !user) {
    throw new Error(response.message ?? "Invalid login response from server");
  }

  return { token, refreshToken, user };
};

/** A rejected owner whose account is inactive gets the reason in the 401 body. */
const getRejectionReason = (error: unknown) =>
  isAxiosError<{ applicationStatus?: string; rejectionReason?: string }>(error) &&
  error.response?.data?.applicationStatus === "rejected"
    ? error.response.data.rejectionReason
    : undefined;

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const navigate = useNavigate();
  const location = useLocation();
  const { showSuccess, showError } = useToast();
  const { mutateAsync: login, isPending } = useLoginMutation();
  const setSession = useAuthStore((state) => state.setSession);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: yupResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    try {
      const response = await login(data);
      const session = resolveSession(response);
      const { role, status } = session.user;

      if (!isDashboardRole(role)) {
        // End the server session we just opened; this app can't use it.
        if (session.refreshToken) {
          void authApi.logout(session.refreshToken).catch(() => undefined);
        }
        showError(
          "This app is for gym owners and staff",
          "Members and trainers sign in with the ActiveHive mobile app.",
        );
        return;
      }

      setSession(session);

      if (status === "pending" || status === "rejected") {
        navigate("/pending-approval", { replace: true });
        return;
      }

      showSuccess("Success", "Login successful");
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? "/dashboard", { replace: true });
    } catch (error) {
      const reason = getRejectionReason(error);
      showError(
        "Unable to sign in",
        reason
          ? `Your gym application was rejected: ${reason}`
          : getApiErrorMessage(error, "Unable to sign in. Please try again."),
      );
    }
  };

  return (
    <Form {...form}>
      <form
        className={cn("flex flex-col gap-6", className)}
        onSubmit={form.handleSubmit(onSubmit)}
        {...props}
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="text-3xl font-bold">Login to your account</h1>
          <p className="text-muted-foreground text-sm text-balance">
            Enter your email below to login to your account
          </p>
        </div>
        <div className="grid gap-6">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" autoComplete="email" placeholder="ade@mail.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center">
                  <FormLabel>Password</FormLabel>
                  <Link
                    to="/forgot-password"
                    className="ml-auto text-sm underline-offset-4 hover:underline"
                  >
                    Forgot your password?
                  </Link>
                </div>
                <FormControl>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter password"
                      autoComplete="current-password"
                      className="pr-11"
                      {...field}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="text-muted-foreground absolute inset-y-0 right-0 flex items-center pr-3 transition-colors hover:text-foreground"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            className="w-full hover:scale-105"
            size="lg"
            loading={isPending}
          >
            Login
          </Button>

        </div>
        <div className="text-center text-sm">
          Don&apos;t have an account?{" "}
          <Link to="/signup" className="underline underline-offset-4">
            Sign up
          </Link>
        </div>
      </form>
    </Form>
  );
}
