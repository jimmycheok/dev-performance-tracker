'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email address'),
  role: z.enum(['DEVELOPER', 'PROJECT_LEAD', 'SUPER_ADMIN'], {
    required_error: 'Role is required',
  }),
});

type FormValues = z.infer<typeof schema>;

interface UserCreateFormProps {
  onSuccess: () => void;
}

const ROLE_OPTIONS = [
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'PROJECT_LEAD', label: 'Project Lead' },
  { value: 'SUPER_ADMIN', label: 'Super Admin' },
] as const;

interface CreateUserResponse {
  data: {
    id: string;
    name: string;
    email: string;
    role: string;
    emailDeliveryFailed?: boolean;
  };
}

export function UserCreateForm({ onSuccess }: UserCreateFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { role: 'DEVELOPER' },
  });

  const selectedRole = watch('role');

  const mutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const res = await apiClient.post<CreateUserResponse>('/api/v1/users', data);
      return res.data;
    },
    onSuccess: (res) => {
      if (res.data.emailDeliveryFailed) {
        toast({
          title: 'User created',
          description: 'Warning: invitation email could not be delivered. You can resend it later.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'User created',
          description: `Invitation sent to ${res.data.email}.`,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      onSuccess();
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      const msg = err.response?.data?.message ?? 'Failed to create user';
      setServerError(Array.isArray(msg) ? msg.join(', ') : msg);
    },
  });

  return (
    <form
      onSubmit={handleSubmit((data) => {
        setServerError(null);
        mutation.mutate(data);
      })}
      className="space-y-5"
    >
      {/* Name */}
      <div className="space-y-1.5">
        <Label htmlFor="name" className="text-zinc-300">
          Name
        </Label>
        <Input
          id="name"
          placeholder="Ahmad Farhan"
          {...register('name')}
          className="bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
        />
        {errors.name && (
          <p className="text-xs text-red-400">{errors.name.message}</p>
        )}
      </div>

      {/* Email */}
      <div className="space-y-1.5">
        <Label htmlFor="email" className="text-zinc-300">
          Email
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="farhan@appbaystudio.com"
          {...register('email')}
          className="bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
        />
        {errors.email && (
          <p className="text-xs text-red-400">{errors.email.message}</p>
        )}
      </div>

      {/* Role */}
      <div className="space-y-2">
        <Label className="text-zinc-300">Role</Label>
        <div className="space-y-2">
          {ROLE_OPTIONS.map((option) => (
            <label
              key={option.value}
              className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
                selectedRole === option.value
                  ? 'border-blue-500 bg-blue-500/10'
                  : 'border-zinc-700 hover:border-zinc-600 bg-zinc-900'
              }`}
            >
              <input
                type="radio"
                value={option.value}
                checked={selectedRole === option.value}
                onChange={() => setValue('role', option.value)}
                className="sr-only"
              />
              <div
                className={`h-4 w-4 rounded-full border-2 flex items-center justify-center ${
                  selectedRole === option.value
                    ? 'border-blue-500'
                    : 'border-zinc-600'
                }`}
              >
                {selectedRole === option.value && (
                  <div className="h-2 w-2 rounded-full bg-blue-500" />
                )}
              </div>
              <span className="text-sm text-zinc-200">{option.label}</span>
            </label>
          ))}
        </div>
        {errors.role && (
          <p className="text-xs text-red-400">{errors.role.message}</p>
        )}
      </div>

      {serverError && (
        <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-md px-3 py-2">
          {serverError}
        </p>
      )}

      <Button
        type="submit"
        disabled={isSubmitting || mutation.isPending}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white"
      >
        {mutation.isPending ? 'Creating...' : 'Create User'}
      </Button>
    </form>
  );
}
