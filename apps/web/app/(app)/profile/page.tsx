'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useAuthStore } from '@/store/auth.store';
import apiClient from '@/lib/api-client';
import { useQueryClient } from '@tanstack/react-query';

const nameSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type NameFormValues = z.infer<typeof nameSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export default function ProfilePage() {
  const { toast } = useToast();
  const { user: storeUser } = useAuthStore();
  const { user: currentUser } = useCurrentUser();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const displayUser = currentUser ?? storeUser;

  const nameForm = useForm<NameFormValues>({
    resolver: zodResolver(nameSchema),
    values: { name: displayUser?.name ?? '' },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  async function onUpdateName(values: NameFormValues) {
    try {
      await apiClient.patch('/api/v1/users/me', { name: values.name });
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      toast({ title: 'Profile updated', description: 'Your name has been updated.' });
    } catch {
      toast({ title: 'Update failed', description: 'Could not update profile.', variant: 'destructive' });
    }
  }

  async function onChangePassword(values: PasswordFormValues) {
    try {
      // Use forgot-password flow or a dedicated change-password endpoint
      // For now we call the reset endpoint using the current password as verification
      await apiClient.patch('/api/v1/users/me/password', {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast({ title: 'Password changed', description: 'Your password has been updated.' });
      passwordForm.reset();
    } catch {
      toast({
        title: 'Password change failed',
        description: 'Check your current password and try again.',
        variant: 'destructive',
      });
    }
  }

  async function handleAvatarUpload(file: File) {
    try {
      const response = await apiClient.post<{ data: { uploadUrl: string; key: string } }>('/api/v1/users/me/avatar');
      const { uploadUrl, key } = response.data.data;

      // Upload directly to S3
      await fetch(uploadUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });

      // Confirm upload by updating avatarUrl
      await apiClient.patch('/api/v1/users/me', { avatarUrl: key });
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
      toast({ title: 'Avatar updated', description: 'Your profile picture has been changed.' });
    } catch {
      toast({ title: 'Upload failed', description: 'Could not upload avatar.', variant: 'destructive' });
    }
  }

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-50">Profile</h1>
        <p className="text-zinc-400 text-sm mt-1">Manage your account settings</p>
      </div>

      {/* Avatar */}
      <Card className="bg-[#18181B] border-zinc-800">
        <CardHeader>
          <CardTitle className="text-zinc-50 text-base">Profile picture</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={displayUser?.avatarUrl ?? undefined} alt={displayUser?.name ?? 'User'} />
            <AvatarFallback className="bg-zinc-700 text-zinc-200 text-lg">
              {displayUser?.name ? getInitials(displayUser.name) : '?'}
            </AvatarFallback>
          </Avatar>
          <div>
            <Button
              variant="outline"
              size="sm"
              className="border-zinc-700 text-zinc-300 hover:bg-zinc-800"
              onClick={() => fileInputRef.current?.click()}
            >
              Change photo
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleAvatarUpload(file);
              }}
            />
            <p className="text-xs text-zinc-500 mt-1">JPG or PNG, max 5 MB</p>
          </div>
        </CardContent>
      </Card>

      {/* Edit name */}
      <Card className="bg-[#18181B] border-zinc-800">
        <CardHeader>
          <CardTitle className="text-zinc-50 text-base">Account info</CardTitle>
          <CardDescription className="text-zinc-500">Update your display name</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={nameForm.handleSubmit(onUpdateName)} className="space-y-4">
            <div className="space-y-2">
              <Label className="text-zinc-300">Email</Label>
              <Input
                value={displayUser?.email ?? ''}
                disabled
                className="bg-zinc-900 border-zinc-700 text-zinc-500"
              />
              <p className="text-xs text-zinc-600">Email cannot be changed</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name" className="text-zinc-300">
                Full name
              </Label>
              <Input
                id="name"
                className="bg-zinc-900 border-zinc-700 text-zinc-50 focus-visible:ring-blue-600"
                {...nameForm.register('name')}
              />
              {nameForm.formState.errors.name && (
                <p className="text-sm text-red-400">{nameForm.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-1">
              <Label className="text-zinc-300">Role</Label>
              <p className="text-sm text-zinc-400 capitalize">{(displayUser?.role ?? '').toLowerCase().replace('_', ' ')}</p>
            </div>
            <Button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              disabled={nameForm.formState.isSubmitting}
            >
              {nameForm.formState.isSubmitting ? 'Saving…' : 'Save changes'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Separator className="bg-zinc-800" />

      {/* Change password */}
      <Card className="bg-[#18181B] border-zinc-800">
        <CardHeader>
          <CardTitle className="text-zinc-50 text-base">Change password</CardTitle>
          <CardDescription className="text-zinc-500">Your new password must be at least 8 characters</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={passwordForm.handleSubmit(onChangePassword)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword" className="text-zinc-300">
                Current password
              </Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                className="bg-zinc-900 border-zinc-700 text-zinc-50 focus-visible:ring-blue-600"
                {...passwordForm.register('currentPassword')}
              />
              {passwordForm.formState.errors.currentPassword && (
                <p className="text-sm text-red-400">{passwordForm.formState.errors.currentPassword.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword" className="text-zinc-300">
                New password
              </Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                className="bg-zinc-900 border-zinc-700 text-zinc-50 focus-visible:ring-blue-600"
                {...passwordForm.register('newPassword')}
              />
              {passwordForm.formState.errors.newPassword && (
                <p className="text-sm text-red-400">{passwordForm.formState.errors.newPassword.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-zinc-300">
                Confirm new password
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                className="bg-zinc-900 border-zinc-700 text-zinc-50 focus-visible:ring-blue-600"
                {...passwordForm.register('confirmPassword')}
              />
              {passwordForm.formState.errors.confirmPassword && (
                <p className="text-sm text-red-400">{passwordForm.formState.errors.confirmPassword.message}</p>
              )}
            </div>
            <Button
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white"
              disabled={passwordForm.formState.isSubmitting}
            >
              {passwordForm.formState.isSubmitting ? 'Updating…' : 'Update password'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
