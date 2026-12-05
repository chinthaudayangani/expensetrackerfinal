import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Panel } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidPassword } from "@/lib/auth-validation";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset Password · Personal Expense Tracker" },
      { name: "description", content: "Choose a new password for your Personal Expense Tracker account." },
      { property: "og:title", content: "Reset Password · Personal Expense Tracker" },
      { property: "og:description", content: "Choose a new password for your Personal Expense Tracker account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [validRecovery, setValidRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("type") !== "recovery") {
      setChecking(false);
      return;
    }

    void supabase.auth.getSession().then(({ data }) => {
      setValidRecovery(Boolean(data.session));
      setChecking(false);
    });
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!isValidPassword(password)) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError("We couldn't update your password. Please try the reset link again.");
      return;
    }
    toast.success("Password updated");
    await navigate({ to: "/", replace: true });
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center py-4">
      <Panel className="w-full p-6 sm:p-8">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
          <LockKeyhole className="h-6 w-6" />
        </span>
        <h1 className="mt-5 font-display text-2xl font-bold">Choose a new password</h1>
        <p className="mt-2 text-sm text-muted-foreground">Use at least 8 characters and keep it somewhere safe.</p>

        {checking ? (
          <div className="mt-8 flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
            <LoaderCircle className="h-5 w-5 animate-spin" /> Checking your reset link…
          </div>
        ) : validRecovery ? (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                className="h-11"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="new-password"
                className="h-11"
                required
              />
            </div>
            {error && <p role="alert" className="rounded-xl bg-expense-soft px-4 py-3 text-sm text-expense">{error}</p>}
            <Button type="submit" size="lg" className="h-12 w-full" disabled={busy}>
              {busy && <LoaderCircle className="animate-spin" />} Save new password
            </Button>
          </form>
        ) : (
          <div className="mt-6 rounded-xl bg-muted p-4 text-sm leading-6 text-muted-foreground">
            This reset link is missing, invalid or has expired. Request a new one from the sign-in page.
          </div>
        )}
        {!validRecovery && !checking && (
          <Button asChild variant="outline" className="mt-5 w-full">
            <Link to="/auth">Back to sign in</Link>
          </Button>
        )}
      </Panel>
    </div>
  );
}
