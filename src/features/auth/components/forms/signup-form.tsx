import { useState } from "react";
import { isAxiosError } from "axios";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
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
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff } from "lucide-react";
import { useOwnerStepOneMutation } from "@/features/gym-owner-registration/services";
import { useGymOwnerRegistrationStore } from "@/store";
import {
  signupSchema,
  type SignupFormValues,
} from "@/features/gym-owner-registration/schema";

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();
  const { mutateAsync: register, isPending } = useOwnerStepOneMutation();
  const setSession = useGymOwnerRegistrationStore((state) => state.setSession);
  const [existingAccountMessage, setExistingAccountMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const form = useForm<SignupFormValues>({
    resolver: yupResolver(signupSchema),
    defaultValues: {
      gymName: "",
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: SignupFormValues) => {
    setExistingAccountMessage(null);
    try {
      const response = await register({
        gymName: data.gymName,
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        password: data.password,
        confirmPassword: data.confirmPassword,
      });
      setSession({ sessionId: response.sessionId, email: data.email });
      if (response.emailSent === false) {
        showError(
          "Verification email not sent",
          "Your details are saved. Use Resend OTP on the next screen.",
        );
      } else {
        showSuccess(
          "Step 1 complete",
          "Check your email for the 6-digit verification code.",
        );
      }
      navigate("/otp");
      form.reset();
    } catch (error) {
      const message = getApiErrorMessage(error, "Unable to create account. Try again.");
      // 409: an account already uses this email, so the owner should sign in.
      if (isAxiosError(error) && error.response?.status === 409) {
        setExistingAccountMessage(message);
      }
      showError("Error", message);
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
          <h1 className="text-2xl font-bold">Step 1 · Owner account</h1>
          <p className="text-muted-foreground text-sm text-balance">
            Tell us about you and your gym. We&apos;ll send a verification email
            before you continue.
          </p>
        </div>

        <div className="grid gap-6">
          {existingAccountMessage ? (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/5 rounded-md border p-3 text-sm"
            >
              <p className="text-destructive font-medium">{existingAccountMessage}</p>
              <Link
                to="/login"
                className="mt-1 inline-block font-medium underline underline-offset-4"
              >
                Go to sign in
              </Link>
            </div>
          ) : null}
          <FormField
            control={form.control}
            name="gymName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Gym name</FormLabel>
                <FormControl>
                  <Input placeholder="ActiveHive Gym" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>First name</FormLabel>
                <FormControl>
                  <Input autoComplete="given-name" placeholder="Ade" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Last name</FormLabel>
                <FormControl>
                  <Input autoComplete="family-name" placeholder="Doe" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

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
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter password"
                      autoComplete="new-password"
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

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Confirm password</FormLabel>
                <FormControl>
                  <div className="relative">
                    <Input
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm password"
                      autoComplete="new-password"
                      className="pr-11"
                      {...field}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="text-muted-foreground absolute inset-y-0 right-0 flex items-center pr-3 transition-colors hover:text-foreground"
                      aria-label={
                        showConfirmPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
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
            Create account
          </Button>

        </div>

        <div className="text-center text-sm">
          Already have an account?{" "}
          <Link to="/login" className="underline underline-offset-4">
            Log in
          </Link>
        </div>
      </form>
    </Form>
  );
}
