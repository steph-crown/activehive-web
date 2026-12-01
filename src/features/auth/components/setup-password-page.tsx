import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import AuthLayout from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/get-api-error-message";
import { useToast } from "@/hooks/use-toast";
import { passwordSchema } from "../lib/password-rules";
import { useSetupPasswordMutation } from "../services/mutations";
import type { InvitedAccountType } from "../types";

const schema = yup.object({
  password: passwordSchema,
  confirmPassword: yup
    .string()
    .required("Please confirm your password")
    .oneOf([yup.ref("password")], "Passwords do not match"),
});

type Values = yup.InferType<typeof schema>;

export function SetupPasswordPage({
  accountType,
}: {
  accountType: InvitedAccountType;
}) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const { showError } = useToast();
  const { mutateAsync, isPending, isSuccess } = useSetupPasswordMutation(accountType);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<Values>({
    resolver: yupResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (values: Values) => {
    if (!token) return;
    try {
      await mutateAsync({ token, ...values });
    } catch (error) {
      showError(
        "Couldn't set your password",
        getApiErrorMessage(error, "The link may have expired. Ask your gym to send a new one."),
      );
    }
  };

  let content;
  if (!token) {
    content = (
      <div className="space-y-3 text-center">
        <h1 className="text-2xl font-bold">Invalid invitation link</h1>
        <p className="text-muted-foreground text-sm">
          Open the link in your invitation email, or ask your gym to send a new one.
        </p>
      </div>
    );
  } else if (isSuccess) {
    content = (
      <div className="space-y-4 text-center">
        <h1 className="text-2xl font-bold">Password set</h1>
        {accountType === "staff" ? (
          <Button asChild size="lg" className="w-full">
            <Link to="/login">Log in</Link>
          </Button>
        ) : (
          <p className="text-muted-foreground text-sm">
            Open the ActiveHive mobile app and sign in with your email and new password.
          </p>
        )}
      </div>
    );
  } else {
    content = (
      <Form {...form}>
        <form className="flex flex-col gap-6" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-bold">Set your password</h1>
            <p className="text-muted-foreground text-sm">
              Choose a password to activate your {accountType} account.
            </p>
          </div>
          {(["password", "confirmPassword"] as const).map((name) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {name === "password" ? "New password" : "Confirm password"}
                  </FormLabel>
                  <FormControl>
                    <Input
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(event) => setShowPassword(event.target.checked)}
            />
            Show passwords
          </label>
          <Button type="submit" size="lg" className="w-full" loading={isPending}>
            Set password
          </Button>
        </form>
      </Form>
    );
  }

  return <AuthLayout>{content}</AuthLayout>;
}
