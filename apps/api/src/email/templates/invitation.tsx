import * as React from 'react';
import { Html, Head, Body, Container, Text, Link, Button, Hr } from '@react-email/components';

interface InvitationEmailProps {
  name: string;
  inviterName: string;
  invitationUrl: string;
}

export function InvitationEmail({ name, inviterName, invitationUrl }: InvitationEmailProps) {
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
            You&apos;ve been invited
          </Text>
          <Text style={{ color: '#A1A1AA', fontSize: '15px', lineHeight: '1.6', marginBottom: '8px' }}>
            Hi {name},
          </Text>
          <Text style={{ color: '#A1A1AA', fontSize: '15px', lineHeight: '1.6', marginBottom: '24px' }}>
            {inviterName} has invited you to join the Developer Performance Tracker. Click the button below to set your
            password and get started.
          </Text>
          <Button
            href={invitationUrl}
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
            Accept Invitation
          </Button>
          <Text style={{ color: '#71717A', fontSize: '13px', marginTop: '24px' }}>
            Or copy this link:{' '}
            <Link href={invitationUrl} style={{ color: '#2563EB' }}>
              {invitationUrl}
            </Link>
          </Text>
          <Hr style={{ borderColor: '#27272A', margin: '24px 0' }} />
          <Text style={{ color: '#52525B', fontSize: '12px' }}>
            This invitation link expires in 7 days. If you did not expect this email, you can safely ignore it.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default InvitationEmail;
