import { AuthPage } from "@/components/auth/auth-page";

export const metadata = { title: "登录" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return <AuthPage mode="login" searchParams={searchParams} />;
}
