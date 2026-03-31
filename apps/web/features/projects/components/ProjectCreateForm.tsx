'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const schema = z
  .object({
    name: z.string().min(1, 'Project name is required').max(200),
    description: z.string().max(2000).optional(),
    clientName: z.string().max(200).optional(),
    worth: z.enum(['HIGH', 'MEDIUM', 'LOW'], { required_error: 'Worth is required' }),
    status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']).optional(),
    budget: z.string().optional(),
    price: z.string().optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    projectLeadId: z.string().optional(),
  })
  .refine(
    (d) => {
      if (d.startDate && d.endDate) {
        return new Date(d.startDate) <= new Date(d.endDate);
      }
      return true;
    },
    { message: 'End date must be after start date', path: ['endDate'] },
  );

type FormValues = z.infer<typeof schema>;

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface ProjectCreateFormProps {
  onSuccess: () => void;
}

export function ProjectCreateForm({ onSuccess }: ProjectCreateFormProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { status: 'PLANNING', worth: 'MEDIUM' },
  });

  const worthValue = watch('worth');
  const statusValue = watch('status');
  const projectLeadId = watch('projectLeadId');

  // Fetch users for project lead selector
  const { data: usersData } = useQuery({
    queryKey: ['users-for-lead'],
    queryFn: async () => {
      const res = await apiClient.get<{ data: UserOption[] }>(
        '/api/v1/users?limit=100&role=PROJECT_LEAD',
      );
      return res.data.data;
    },
  });

  const leads = usersData ?? [];

  const mutation = useMutation({
    mutationFn: async (data: FormValues) => {
      const payload = {
        name: data.name,
        description: data.description || undefined,
        clientName: data.clientName || undefined,
        worth: data.worth,
        status: data.status,
        budget: data.budget ? parseFloat(data.budget) : undefined,
        price: data.price ? parseFloat(data.price) : undefined,
        startDate: data.startDate || undefined,
        endDate: data.endDate || undefined,
        projectLeadId: data.projectLeadId || undefined,
      };
      const res = await apiClient.post<{ data: { id: string } }>('/api/v1/projects', payload);
      return res.data;
    },
    onSuccess: () => {
      toast({ title: 'Project created successfully.' });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      onSuccess();
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      const msg = err.response?.data?.message ?? 'Failed to create project';
      setServerError(Array.isArray(msg) ? msg.join(', ') : msg);
    },
  });

  return (
    <form
      onSubmit={handleSubmit((data) => {
        setServerError(null);
        mutation.mutate(data);
      })}
      className="space-y-4"
    >
      {/* Name */}
      <div className="space-y-1.5">
        <Label htmlFor="proj-name" className="text-zinc-300">
          Project Name <span className="text-red-400">*</span>
        </Label>
        <Input
          id="proj-name"
          placeholder="Client Portal Redesign"
          {...register('name')}
          className="bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
        />
        {errors.name && <p className="text-xs text-red-400">{errors.name.message}</p>}
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <Label htmlFor="proj-desc" className="text-zinc-300">
          Description
        </Label>
        <Textarea
          id="proj-desc"
          placeholder="Brief project description..."
          {...register('description')}
          className="bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500 resize-none"
          rows={3}
        />
      </div>

      {/* Client Name */}
      <div className="space-y-1.5">
        <Label htmlFor="proj-client" className="text-zinc-300">
          Client Name
        </Label>
        <Input
          id="proj-client"
          placeholder="Acme Corp"
          {...register('clientName')}
          className="bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
        />
      </div>

      {/* Worth + Status */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-zinc-300">
            Worth <span className="text-red-400">*</span>
          </Label>
          <Select value={worthValue} onValueChange={(v) => setValue('worth', v as 'HIGH' | 'MEDIUM' | 'LOW')}>
            <SelectTrigger className="bg-zinc-900 border-zinc-700 text-zinc-300">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-700">
              <SelectItem value="HIGH" className="text-zinc-300">High</SelectItem>
              <SelectItem value="MEDIUM" className="text-zinc-300">Medium</SelectItem>
              <SelectItem value="LOW" className="text-zinc-300">Low</SelectItem>
            </SelectContent>
          </Select>
          {errors.worth && <p className="text-xs text-red-400">{errors.worth.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label className="text-zinc-300">Status</Label>
          <Select
            value={statusValue}
            onValueChange={(v) => setValue('status', v as FormValues['status'])}
          >
            <SelectTrigger className="bg-zinc-900 border-zinc-700 text-zinc-300">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-zinc-900 border-zinc-700">
              <SelectItem value="PLANNING" className="text-zinc-300">Planning</SelectItem>
              <SelectItem value="ACTIVE" className="text-zinc-300">Active</SelectItem>
              <SelectItem value="ON_HOLD" className="text-zinc-300">On Hold</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Budget + Price */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="proj-budget" className="text-zinc-300">Budget (MYR)</Label>
          <Input
            id="proj-budget"
            type="number"
            min="0"
            placeholder="50000"
            {...register('budget')}
            className="bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="proj-price" className="text-zinc-300">Price (MYR)</Label>
          <Input
            id="proj-price"
            type="number"
            min="0"
            placeholder="80000"
            {...register('price')}
            className="bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-500"
          />
        </div>
      </div>

      {/* Start + End dates */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="proj-start" className="text-zinc-300">Start Date</Label>
          <Input
            id="proj-start"
            type="date"
            {...register('startDate')}
            className="bg-zinc-900 border-zinc-700 text-zinc-300"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="proj-end" className="text-zinc-300">End Date</Label>
          <Input
            id="proj-end"
            type="date"
            {...register('endDate')}
            className="bg-zinc-900 border-zinc-700 text-zinc-300"
          />
          {errors.endDate && <p className="text-xs text-red-400">{errors.endDate.message}</p>}
        </div>
      </div>

      {/* Project Lead */}
      <div className="space-y-1.5">
        <Label className="text-zinc-300">Project Lead</Label>
        <Select
          value={projectLeadId ?? 'NONE'}
          onValueChange={(v) => setValue('projectLeadId', v === 'NONE' ? undefined : v)}
        >
          <SelectTrigger className="bg-zinc-900 border-zinc-700 text-zinc-300">
            <SelectValue placeholder="Select project lead (optional)" />
          </SelectTrigger>
          <SelectContent className="bg-zinc-900 border-zinc-700">
            <SelectItem value="NONE" className="text-zinc-400">None</SelectItem>
            {leads.map((lead) => (
              <SelectItem key={lead.id} value={lead.id} className="text-zinc-300">
                {lead.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {serverError && (
        <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-md px-3 py-2">
          {serverError}
        </p>
      )}

      <Button
        type="submit"
        disabled={mutation.isPending}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white mt-2"
      >
        {mutation.isPending ? 'Creating...' : 'Create Project'}
      </Button>
    </form>
  );
}
