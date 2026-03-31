import * as React from 'react';
import { Html, Head, Body, Container, Text, Link, Button, Hr } from '@react-email/components';

interface PasswordResetEmailProps {
  name: string;
  resetUrl: string;
}

export function PasswordResetEmail({ name, resetUrl }: PasswordResetEmailProps) {
  return (
    <Html>
      <Head />
      <Body style={{ backgroundColor: '#09090B', fontFamily: 'Inter, system-ui, sans-serif', margin: 0, padding: 0 }}>
        <Container style={{ maxWidth: '560px', margin: '40px auto', padding: '0 20px' }}>
          <Text style={{ color: '#FAFAFA', fontSize: '24px', fontWeight: '700', marginBottom: '8px' }}>
            Developer Performance Tracker
          </Text>
          <Hr style={{ borderColor: '#27272A', margin: '24px 0' }} />
          <Text style={{ color: '#FAFAFA', fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>
            Reset your password
          </Text>
          <Text style={{ color: '#A1A1AA', fontSize: '15px', lineHeight: '1.6', marginBottom: '8px' }}>
            Hi {name},
          </Text>
          <Text style={{ color: '#A1A1AA', fontSize: '15px', lineHeight: '1.6', marginBottom: '24px' }}>
            We received a request to reset your password. Click the button below to choose a new password.
          </Text>
          <Button
            href={resetUrl}
            style={{
              backgroundColor: '#2563EB',
              color: '#FAFAFA',
              padding: '12px 24px',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: '600',
              textDecoration: 'none',
              display: 'inline-block',
            }}
          >
            Reset Password
          </Button>
          <Text style={{ color: '#71717A', fontSize: '13px', marginTop: '24px' }}>
            Or copy this link:{' '}
            <Link href={resetUrl} style={{ color: '#2563EB' }}>
              {resetUrl}
            </Link>
          </Text>
          <Hr style={{ borderColor: '#27272A', margin: '24px 0' }} />
          <Text style={{ color: '#F87171', fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>
            This link expires in 24 hours.
          </Text>
          <Text style={{ color: '#52525B', fontSize: '12px' }}>
            If you did not request a password reset, you can safely ignore this email. Your password will not change.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default PasswordResetEmail;
