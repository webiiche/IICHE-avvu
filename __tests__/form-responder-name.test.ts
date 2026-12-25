import { describe, expect, it } from 'vitest';
import { getResponderDisplayName } from '@/lib/form-responder-fields';

const field = (label: string) => ({ id: label, field_type: 'text', label });

describe('getResponderDisplayName', () => {
  const answers = {
    'Player - 4  Name and Roll no ': 'Fourth Player',
    'Team Captain Name and Roll no ': 'The Captain',
    'Team Name': 'Red Devils',
  };
  const fields = ['Team Name', 'Team Captain Name and Roll no ', 'Player - 4  Name and Roll no '].map(field);

  it('shows the team name for a team registration', () => {
    expect(getResponderDisplayName(answers, fields)).toBe('Red Devils');
  });

  it('keeps the person name when the form asks for one', () => {
    expect(getResponderDisplayName({ ...answers, Name: 'Asha' }, [...fields, field('Name')])).toBe('Asha');
  });

  it('falls back when the team name is blank', () => {
    expect(getResponderDisplayName({ 'Team Name': ' ' }, fields, { name: 'Member' })).toBe('Member');
  });
});
