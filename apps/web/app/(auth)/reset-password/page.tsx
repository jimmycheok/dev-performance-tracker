'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import apiClient from '@/lib/api-client';

const resetSchema = z
  .object({
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
  });

  async function onSubmit(values: ResetFormValues) {
    if (!token) {
      toast({ title: 'Invalid link', description: 'No reset token found. Please request a new reset link.', variant: 'destructive' });
      return;
    }

    try {
      await apiClient.post('/api/v1/auth/reset-password', { token, newPassword: values.newPassword });
      toast({
        title: 'Password reset',
        description: 'Your password has been updated. Please sign in with your new password.',
      });
      router.replace('/login');
    } catch {
      toast({
        title: 'Reset failed',
        description: 'The reset link is invalid or has expired. Please request a new one.',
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
        <CardTitle className="text-2xl text-zinc-50">Set new password</CardTitle>
        <CardDescription className="text-zinc-400">Enter your new password below.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="newPassword" className="text-zinc-300">
              New password
            </Label>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              className="bg-zinc-900 border-zinc-700 text-zinc-50 placeholder:text-zinc-600 focus-visible:ring-blue-600"
              {...register('newPassword')}
            />
            {errors.newPassword && <p className="text-sm text-red-400">{errors.newPassword.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-zinc-300">
              Confirm password
            </Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              className="bg-zinc-900 border-zinc-700 text-zinc-50 placeholder:text-zinc-600 focus-visible:ring-blue-600"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && <p className="text-sm text-red-400">{errors.confirmPassword.message}</p>}
          </div>

          <Button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Resetting…' : 'Reset password'}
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="text-zinc-400">Loading…</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
