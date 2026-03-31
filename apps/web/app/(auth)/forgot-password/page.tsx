'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/api-client';

const forgotSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
  });

  async function onSubmit(values: ForgotFormValues) {
    try {
      await apiClient.post('/api/v1/auth/forgot-password', values);
      toast({
        title: 'Reset email sent',
        description: 'If that email exists in our system, a password reset link has been sent.',
      });
      reset();
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Please try again later.',
        variant: 'destructive',
      });
    }
  }

  return (
    <Card className="w-full max-w-md bg-[#18181B] border-zinc-800">
      <CardHeader className="space-y-1">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xl font-bold text-zinc-50 font-mono">DPT</span>
        </div>
        <CardTitle className="text-2xl text-zinc-50">Forgot password</CardTitle>
        <CardDescription className="text-zinc-400">
          Enter your email address and we&apos;ll send you a reset link if your account exists.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-zinc-300">
              Email
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="you@appbaystudio.com"
              autoComplete="email"
              className="bg-zinc-900 border-zinc-700 text-zinc-50 placeholder:text-zinc-600 focus-visible:ring-blue-600"
              {...register('email')}
            />
            {errors.email && <p className="text-sm text-red-400">{errors.email.message}</p>}
          </div>

          <Button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </Button>

          <div className="text-center">
            <Link href="/login" className="text-sm text-zinc-400 hover:text-zinc-300 transition-colors">
              Back to sign in
            </Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
