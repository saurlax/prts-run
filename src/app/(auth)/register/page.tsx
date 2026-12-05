import { AuthPage } from "@/components/auth/auth-page";

export const metadata = { title: "注册" };

export default function RegisterPage({ searchParams }: PageProps<"/register">) {
  return <AuthPage mode="register" searchParams={searchParams} />;
}
