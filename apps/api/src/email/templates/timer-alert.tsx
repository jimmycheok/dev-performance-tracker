import * as React from 'react';
import { Html, Head, Body, Container, Text, Button, Hr } from '@react-email/components';

interface TimerAlertEmailProps {
  userName: string;
  taskTitle: string;
  elapsedHours: number;
}

export function TimerAlertEmail({ userName, taskTitle, elapsedHours }: TimerAlertEmailProps) {
  const appUrl = process.env['NEXT_PUBLIC_APP_URL'] ?? 'http://localhost:3000';

  return (
    <Html>
      <Head />
      <Body
        style={{
          backgroundColor: '#09090B',
          fontFamily: 'Inter, system-ui, sans-serif',
          margin: 0,
          padding: 0,
        }}
      >
        <Container style={{ maxWidth: '560px', margin: '40px auto', padding: '0 20px' }}>
          <Text
            style={{
              color: '#FAFAFA',
              fontSize: '24px',
              fontWeight: '700',
              marginBottom: '8px',
            }}
          >
            Developer Performance Tracker
          </Text>
          <Hr style={{ borderColor: '#27272A', margin: '24px 0' }} />

          <Text
            style={{
              color: '#FBBF24',
              fontSize: '18px',
              fontWeight: '600',
              marginBottom: '8px',
            }}
          >
            Timer Running for {elapsedHours} Hours
          </Text>

          <Text
            style={{
              color: '#A1A1AA',
              fontSize: '15px',
              lineHeight: '1.6',
              marginBottom: '8px',
            }}
          >
            Hi {userName},
          </Text>

          <Text
            style={{
              color: '#A1A1AA',
              fontSize: '15px',
              lineHeight: '1.6',
              marginBottom: '24px',
            }}
          >
            Your timer has been running for{' '}
            <span style={{ color: '#FAFAFA', fontWeight: '600' }}>{elapsedHours} hours</span> on
            task:{' '}
            <span style={{ color: '#FAFAFA', fontWeight: '600' }}>&ldquo;{taskTitle}&rdquo;</span>.
            Remember to stop it when you&apos;re done.
          </Text>

          <Button
            href={`${appUrl}/projects`}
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
            Stop Timer
          </Button>

          <Hr style={{ borderColor: '#27272A', margin: '24px 0' }} />

          <Text style={{ color: '#52525B', fontSize: '12px' }}>
            This is an automated reminder from Developer Performance Tracker. If you have already
            stopped your timer, please ignore this message.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default TimerAlertEmail;
