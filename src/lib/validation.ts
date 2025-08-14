import { z } from 'zod';

// Phone number validation - supports international formats
const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;

// Email validation schema
export const emailSchema = z.string()
  .email('Please enter a valid email address')
  .max(254, 'Email address is too long')
  .transform(email => email.toLowerCase().trim());

// Name validation schema
export const nameSchema = z.string()
  .min(1, 'Name is required')
  .max(100, 'Name must be less than 100 characters')
  .regex(/^[a-zA-Z\s\-'\.]+$/, 'Name can only contain letters, spaces, hyphens, apostrophes, and periods')
  .transform(name => name.trim());

// Phone validation schema
export const phoneSchema = z.string()
  .min(1, 'Phone number is required')
  .max(20, 'Phone number is too long')
  .regex(phoneRegex, 'Please enter a valid phone number')
  .transform(phone => phone.replace(/\s+/g, ''));

// Text input validation (for itineraries, addresses, etc.)
export const textInputSchema = z.string()
  .min(1, 'This field is required')
  .max(1000, 'Text must be less than 1000 characters')
  .transform(text => text.trim())
  .refine(text => text.length > 0, 'This field cannot be empty');

// Group member validation
export const groupMemberSchema = z.object({
  name: nameSchema,
  email: emailSchema
});

// Validation functions
export const validateEmail = (email: string): { isValid: boolean; error?: string; value?: string } => {
  try {
    const result = emailSchema.parse(email);
    return { isValid: true, value: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { isValid: false, error: error.errors[0].message };
    }
    return { isValid: false, error: 'Invalid email format' };
  }
};

export const validateName = (name: string): { isValid: boolean; error?: string; value?: string } => {
  try {
    const result = nameSchema.parse(name);
    return { isValid: true, value: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { isValid: false, error: error.errors[0].message };
    }
    return { isValid: false, error: 'Invalid name format' };
  }
};

export const validatePhone = (phone: string): { isValid: boolean; error?: string; value?: string } => {
  try {
    const result = phoneSchema.parse(phone);
    return { isValid: true, value: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { isValid: false, error: error.errors[0].message };
    }
    return { isValid: false, error: 'Invalid phone number format' };
  }
};

export const validateTextInput = (text: string): { isValid: boolean; error?: string; value?: string } => {
  try {
    const result = textInputSchema.parse(text);
    return { isValid: true, value: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { isValid: false, error: error.errors[0].message };
    }
    return { isValid: false, error: 'Invalid input' };
  }
};

// Sanitize HTML content to prevent XSS
export const sanitizeHtml = (input: string): string => {
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

// Rate limiting helper
export class RateLimiter {
  private attempts: Map<string, { count: number; resetTime: number }> = new Map();
  
  constructor(private maxAttempts: number = 5, private windowMs: number = 60000) {}
  
  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const userAttempts = this.attempts.get(identifier);
    
    if (!userAttempts || now > userAttempts.resetTime) {
      this.attempts.set(identifier, { count: 1, resetTime: now + this.windowMs });
      return true;
    }
    
    if (userAttempts.count >= this.maxAttempts) {
      return false;
    }
    
    userAttempts.count++;
    return true;
  }
  
  reset(identifier: string): void {
    this.attempts.delete(identifier);
  }
}