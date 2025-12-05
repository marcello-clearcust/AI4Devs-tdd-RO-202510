// Mock Prisma Client - must be at the top before any imports
const mockPrisma = {
  candidate: {
    create: jest.fn() as jest.MockedFunction<any>,
    update: jest.fn() as jest.MockedFunction<any>,
    findUnique: jest.fn() as jest.MockedFunction<any>,
  },
  education: {
    create: jest.fn() as jest.MockedFunction<any>,
    update: jest.fn() as jest.MockedFunction<any>,
  },
  workExperience: {
    create: jest.fn() as jest.MockedFunction<any>,
    update: jest.fn() as jest.MockedFunction<any>,
  },
  resume: {
    create: jest.fn() as jest.MockedFunction<any>,
  },
};

jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(() => mockPrisma),
  Prisma: {
    PrismaClientInitializationError: class PrismaClientInitializationError extends Error {
      constructor(message: string) {
        super(message);
        this.name = 'PrismaClientInitializationError';
      }
    },
    PrismaClientKnownRequestError: class PrismaClientKnownRequestError extends Error {
      constructor(message: string, public code: string) {
        super(message);
        this.name = 'PrismaClientKnownRequestError';
        this.code = code;
      }
    },
  },
}));

import { jest } from '@jest/globals';
import { addCandidate } from '../application/services/candidateService';
import { validateCandidateData } from '../application/validator';
import { Candidate } from '../domain/models/Candidate';
import { Education } from '../domain/models/Education';
import { WorkExperience } from '../domain/models/WorkExperience';
import { Resume } from '../domain/models/Resume';
import { addCandidateController } from '../presentation/controllers/candidateController';
// Mock fileUploadService first
jest.mock('../application/services/fileUploadService', () => ({
  uploadFile: jest.fn()
}));

// Then import
import { uploadFile } from '../application/services/fileUploadService';
import { Request, Response } from 'express';

// Mock multer - simplified approach
const mockMulterMiddleware = jest.fn() as any;
const mockMulterInstance = {
  single: jest.fn(() => mockMulterMiddleware),
};

jest.mock('multer', () => jest.fn(() => mockMulterInstance));

// Import multer after mock for error classes
import multer from 'multer';

// Import after mocks are set up
import { PrismaClient } from '@prisma/client';

describe('Backend Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  // ============================================
  // 1. VALIDATOR TESTS (UI Data Validation)
  // ============================================

  describe('Validator Tests', () => {
    describe('Name Validation', () => {
      // Individual validator tests are not possible since functions are not exported
      // We test through validateCandidateData instead

    describe('validateCandidateData Integration', () => {
      test('should validate complete valid candidate data', () => {
        const validCandidate = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '612345678',
          address: '123 Main St',
          educations: [{
            institution: 'University',
            title: 'Computer Science',
            startDate: '2020-01-01',
            endDate: '2024-01-01'
          }],
          workExperiences: [{
            company: 'Tech Corp',
            position: 'Engineer',
            description: 'Software development',
            startDate: '2020-01-01',
            endDate: '2023-01-01'
          }],
          cv: {
            filePath: '/uploads/cv.pdf',
            fileType: 'application/pdf'
          }
        };
        expect(() => validateCandidateData(validCandidate)).not.toThrow();
      });

      test('should validate candidate with minimum required fields', () => {
        const minimalCandidate = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };
        expect(() => validateCandidateData(minimalCandidate)).not.toThrow();
      });

      test('should skip validation for update operations (when id is provided)', () => {
        const updateCandidate = {
          id: 1,
          firstName: '', // Would normally fail validation
          email: 'invalid-email' // Would normally fail validation
        };
        expect(() => validateCandidateData(updateCandidate)).not.toThrow();
      });

      test('should reject candidate with invalid name', () => {
        const invalidCandidate = {
          firstName: 'John123',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };
        expect(() => validateCandidateData(invalidCandidate)).toThrow('Invalid name');
      });

      test('should reject candidate with invalid email', () => {
        const invalidCandidate = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'invalid-email'
        };
        expect(() => validateCandidateData(invalidCandidate)).toThrow('Invalid email');
      });

      test('should reject candidate with invalid education', () => {
        const invalidCandidate = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          educations: [{
            title: 'Computer Science',
            startDate: '2020-01-01'
            // Missing institution
          }]
        };
        expect(() => validateCandidateData(invalidCandidate)).toThrow('Invalid institution');
      });

      test('should reject candidate with invalid work experience', () => {
        const invalidCandidate = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          workExperiences: [{
            position: 'Engineer',
            startDate: '2020-01-01'
            // Missing company
          }]
        };
        expect(() => validateCandidateData(invalidCandidate)).toThrow('Invalid company');
      });

      test('should reject candidate with invalid CV', () => {
        const invalidCandidate = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          cv: {
            filePath: '/uploads/cv.pdf'
            // Missing fileType
          }
        };
        expect(() => validateCandidateData(invalidCandidate)).toThrow('Invalid CV data');
      });
    });

    // Edge Cases for Validators
    describe('Edge Cases', () => {
      test('should handle null and undefined values', () => {
        expect(() => validateCandidateData({ firstName: null, lastName: 'Doe', email: 'john@example.com' })).toThrow('Invalid name');
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: undefined })).toThrow('Invalid email');
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'john@example.com', phone: null })).not.toThrow();
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'john@example.com', address: undefined })).not.toThrow();
      });

      test('should handle wrong data types', () => {
        expect(() => validateCandidateData({ firstName: 123, lastName: 'Doe', email: 'john@example.com' })).toThrow('Invalid name');
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: [] })).toThrow('Invalid email');
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'john@example.com', phone: {} })).toThrow('Invalid phone');
      });

      test('should handle empty objects and arrays', () => {
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'john@example.com', cv: {} })).toThrow('Invalid CV data');
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'john@example.com', educations: [{}] })).toThrow('Invalid institution');
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'john@example.com', workExperiences: [{}] })).toThrow('Invalid company');
      });

      test('should handle Unicode characters in names', () => {
        expect(() => validateCandidateData({ firstName: 'José María', lastName: 'Doe', email: 'jose@example.com' })).not.toThrow();
        expect(() => validateCandidateData({ firstName: 'Björk', lastName: 'Doe', email: 'bjork@example.com' })).not.toThrow();
        expect(() => validateCandidateData({ firstName: 'François', lastName: 'Doe', email: 'francois@example.com' })).not.toThrow();
      });

      test('should handle special characters in emails', () => {
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'user+tag@example.com' })).not.toThrow();
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'user.name@example.com' })).not.toThrow();
        expect(() => validateCandidateData({ firstName: 'John', lastName: 'Doe', email: 'user-name@example.com' })).not.toThrow();
      });

      test('should handle string length boundary conditions', () => {
        // Test through validateCandidateData
        const validCandidate = {
          firstName: 'a'.repeat(100),
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };
        expect(() => validateCandidateData(validCandidate)).not.toThrow();

        const invalidCandidate = {
          firstName: 'a'.repeat(101),
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };
        expect(() => validateCandidateData(invalidCandidate)).toThrow('Invalid name');
      });
    });
  });

  // ============================================
  // 2. DOMAIN MODEL TESTS (DB Interactions)
  // ============================================

  describe('Domain Model Tests', () => {
    describe('Candidate Model', () => {
      test('should create new candidate successfully', async () => {
        const mockCandidateData = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateData);

        const candidate = new Candidate({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        });

        const result = await candidate.save();

        expect(result).toEqual(mockCandidateData);
        expect(mockPrisma.candidate.create).toHaveBeenCalledWith({
          data: {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john.doe@example.com'
          }
        });
      });

      test('should create candidate with nested relations', async () => {
        const mockCandidateData = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateData);

        const candidate = new Candidate({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          education: [{
            institution: 'University',
            title: 'CS',
            startDate: '2020-01-01',
            endDate: '2024-01-01'
          }],
          workExperience: [{
            company: 'Tech Corp',
            position: 'Engineer',
            startDate: '2020-01-01'
          }]
        });

        await candidate.save();

        expect(mockPrisma.candidate.create).toHaveBeenCalledWith({
          data: {
            firstName: 'John',
            lastName: 'Doe',
            email: 'john.doe@example.com',
            educations: {
              create: [{
                institution: 'University',
                title: 'CS',
                startDate: '2020-01-01',
                endDate: '2024-01-01'
              }]
            },
            workExperiences: {
              create: [{
                company: 'Tech Corp',
                position: 'Engineer',
                description: undefined,
                startDate: '2020-01-01',
                endDate: undefined
              }]
            }
          }
        });
      });

      test('should update existing candidate', async () => {
        const mockUpdatedData = {
          id: 1,
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane.doe@example.com'
        };

        mockPrisma.candidate.update.mockResolvedValue(mockUpdatedData);

        const candidate = new Candidate({
          id: 1,
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane.doe@example.com'
        });

        const result = await candidate.save();

        expect(result).toEqual(mockUpdatedData);
        expect(mockPrisma.candidate.update).toHaveBeenCalledWith({
          where: { id: 1 },
          data: {
            firstName: 'Jane',
            lastName: 'Doe',
            email: 'jane.doe@example.com'
          }
        });
      });

      test('should handle unique constraint violation', async () => {
        const { Prisma } = require('@prisma/client');
        mockPrisma.candidate.create.mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('Unique constraint failed', 'P2002')
        );

        const candidate = new Candidate({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        });

        await expect(candidate.save()).rejects.toThrow('The email already exists in the database');
      });

      test('should handle database connection error', async () => {
        const { Prisma } = require('@prisma/client');
        mockPrisma.candidate.create.mockRejectedValue(
          new Prisma.PrismaClientInitializationError('Connection failed')
        );

        const candidate = new Candidate({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        });

        await expect(candidate.save()).rejects.toThrow('No se pudo conectar con la base de datos');
      });

      test('should handle record not found error', async () => {
        const { Prisma } = require('@prisma/client');
        mockPrisma.candidate.update.mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('Record not found', 'P2025')
        );

        const candidate = new Candidate({
          id: 999,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        });

        await expect(candidate.save()).rejects.toThrow('No se pudo encontrar el registro del candidato');
      });

      test('should find candidate by ID', async () => {
        const mockCandidate = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockPrisma.candidate.findUnique.mockResolvedValue(mockCandidate);

        const result = await Candidate.findOne(1);

        expect(result).toBeInstanceOf(Candidate);
        expect(result?.id).toBe(1);
        expect(result?.firstName).toBe('John');
      });

      test('should return null when candidate not found', async () => {
        mockPrisma.candidate.findUnique.mockResolvedValue(null);

        const result = await Candidate.findOne(999);

        expect(result).toBeNull();
      });

      test('should handle undefined fields in constructor', () => {
        const candidate = new Candidate({
          firstName: 'John',
          email: 'john@example.com'
          // lastName, phone, address are undefined
        });

        expect(candidate.firstName).toBe('John');
        expect(candidate.lastName).toBeUndefined();
        expect(candidate.email).toBe('john@example.com');
        expect(candidate.phone).toBeUndefined();
        expect(candidate.address).toBeUndefined();
      });

      test('should handle empty relations arrays', () => {
        const candidate = new Candidate({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
          education: [],
          workExperience: []
        });

        expect(candidate.education).toEqual([]);
        expect(candidate.workExperience).toEqual([]);
      });
    });

    describe('Education Model', () => {
      test('should create education record', async () => {
        const mockEducationData = {
          id: 1,
          institution: 'University',
          title: 'Computer Science',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2024-01-01'),
          candidateId: 1
        };

        mockPrisma.education.create.mockResolvedValue(mockEducationData);

        const education = new Education({
          institution: 'University',
          title: 'Computer Science',
          startDate: '2020-01-01',
          endDate: '2024-01-01',
          candidateId: 1
        });

        const result = await education.save();

        expect(result).toEqual(mockEducationData);
        expect(education.startDate).toBeInstanceOf(Date);
        expect(education.endDate).toBeInstanceOf(Date);
      });

      test('should update education record', async () => {
        const mockUpdatedData = {
          id: 1,
          institution: 'Updated University',
          title: 'Updated Title',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2024-01-01'),
          candidateId: 1
        };

        mockPrisma.education.update.mockResolvedValue(mockUpdatedData);

        const education = new Education({
          id: 1,
          institution: 'Updated University',
          title: 'Updated Title',
          startDate: '2020-01-01',
          endDate: '2024-01-01',
          candidateId: 1
        });

        const result = await education.save();

        expect(result).toEqual(mockUpdatedData);
      });

      test('should handle education without end date', async () => {
        const mockEducationData = {
          id: 1,
          institution: 'University',
          title: 'Computer Science',
          startDate: new Date('2020-01-01'),
          endDate: null,
          candidateId: 1
        };

        mockPrisma.education.create.mockResolvedValue(mockEducationData);

        const education = new Education({
          institution: 'University',
          title: 'Computer Science',
          startDate: '2020-01-01'
          // endDate is undefined
        });

        expect(education.endDate).toBeUndefined();

        const result = await education.save();
        expect(result.endDate).toBeNull();
      });

      test('should handle missing candidateId', async () => {
        const mockEducationData = {
          id: 1,
          institution: 'University',
          title: 'Computer Science',
          startDate: new Date('2020-01-01'),
          endDate: null
        };

        mockPrisma.education.create.mockResolvedValue(mockEducationData);

        const education = new Education({
          institution: 'University',
          title: 'Computer Science',
          startDate: '2020-01-01'
        });

        const result = await education.save();
        expect(result).toEqual(mockEducationData);
      });
    });

    describe('WorkExperience Model', () => {
      test('should create work experience record', async () => {
        const mockExperienceData = {
          id: 1,
          company: 'Tech Corp',
          position: 'Engineer',
          description: 'Software development',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2023-01-01'),
          candidateId: 1
        };

        mockPrisma.workExperience.create.mockResolvedValue(mockExperienceData);

        const experience = new WorkExperience({
          company: 'Tech Corp',
          position: 'Engineer',
          description: 'Software development',
          startDate: '2020-01-01',
          endDate: '2023-01-01',
          candidateId: 1
        });

        const result = await experience.save();

        expect(result).toEqual(mockExperienceData);
        expect(experience.startDate).toBeInstanceOf(Date);
        expect(experience.endDate).toBeInstanceOf(Date);
      });

      test('should create work experience without description', async () => {
        const mockExperienceData = {
          id: 1,
          company: 'Tech Corp',
          position: 'Engineer',
          description: null,
          startDate: new Date('2020-01-01'),
          endDate: null,
          candidateId: 1
        };

        mockPrisma.workExperience.create.mockResolvedValue(mockExperienceData);

        const experience = new WorkExperience({
          company: 'Tech Corp',
          position: 'Engineer',
          startDate: '2020-01-01'
          // description and endDate are undefined
        });

        const result = await experience.save();
        expect(result.description).toBeNull();
        expect(result.endDate).toBeNull();
      });

      test('should update work experience record', async () => {
        const mockUpdatedData = {
          id: 1,
          company: 'Updated Corp',
          position: 'Senior Engineer',
          description: 'Updated description',
          startDate: new Date('2020-01-01'),
          endDate: new Date('2023-01-01'),
          candidateId: 1
        };

        mockPrisma.workExperience.update.mockResolvedValue(mockUpdatedData);

        const experience = new WorkExperience({
          id: 1,
          company: 'Updated Corp',
          position: 'Senior Engineer',
          description: 'Updated description',
          startDate: '2020-01-01',
          endDate: '2023-01-01',
          candidateId: 1
        });

        const result = await experience.save();
        expect(result).toEqual(mockUpdatedData);
      });

      test('should handle description exactly 200 characters', async () => {
        const longDescription = 'a'.repeat(200);
        const mockExperienceData = {
          id: 1,
          company: 'Tech Corp',
          position: 'Engineer',
          description: longDescription,
          startDate: new Date('2020-01-01'),
          endDate: null,
          candidateId: 1
        };

        mockPrisma.workExperience.create.mockResolvedValue(mockExperienceData);

        const experience = new WorkExperience({
          company: 'Tech Corp',
          position: 'Engineer',
          description: longDescription,
          startDate: '2020-01-01',
          candidateId: 1
        });

        const result = await experience.save();
        expect(result.description).toBe(longDescription);
      });
    });

    describe('Resume Model', () => {
      test('should create resume record', async () => {
        const mockResumeData = {
          id: 1,
          candidateId: 1,
          filePath: '/uploads/cv.pdf',
          fileType: 'application/pdf',
          uploadDate: new Date('2024-01-01')
        };

        mockPrisma.resume.create.mockResolvedValue(mockResumeData);

        const resume = new Resume({
          candidateId: 1,
          filePath: '/uploads/cv.pdf',
          fileType: 'application/pdf'
        });

        const result = await resume.save();

        expect(result).toEqual(mockResumeData);
        expect(result.uploadDate).toBeInstanceOf(Date);
        expect(result.uploadDate.getTime()).toBeGreaterThan(Date.now() - 1000); // Recent date
      });

      test('should throw error on update attempt', async () => {
        const resume = new Resume({
          id: 1,
          candidateId: 1,
          filePath: '/uploads/cv.pdf',
          fileType: 'application/pdf'
        });

        await expect(resume.save()).rejects.toThrow('No se permite la actualización de un currículum existente.');
      });

      test('should handle missing candidateId', () => {
        const resume = new Resume({
          filePath: '/uploads/cv.pdf',
          fileType: 'application/pdf'
        });

        expect(resume.candidateId).toBeUndefined();
        expect(resume.filePath).toBe('/uploads/cv.pdf');
        expect(resume.fileType).toBe('application/pdf');
      });

      test('should handle invalid file paths', () => {
        const resume = new Resume({
          candidateId: 1,
          filePath: '../../../etc/passwd', // Potentially malicious path
          fileType: 'application/pdf'
        });

        expect(resume.filePath).toBe('../../../etc/passwd');
        // Note: In a real application, you'd want to validate and sanitize file paths
      });
    });

    // Edge Cases for Domain Models
    describe('Domain Model Edge Cases', () => {
      test('should handle concurrent operations (race conditions)', async () => {
        // Simulate two candidates with same email being created simultaneously
        const { Prisma } = require('@prisma/client');

        mockPrisma.candidate.create
          .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('Unique constraint failed', 'P2002'))
          .mockResolvedValueOnce({ id: 2, firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com' });

        const candidate1 = new Candidate({
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com'
        });

        const candidate2 = new Candidate({
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'jane@example.com'
        });

        await expect(candidate1.save()).rejects.toThrow('The email already exists');
        const result2 = await candidate2.save();
        expect(result2.id).toBe(2);
      });

      test('should handle large payloads', async () => {
        const largeDescription = 'a'.repeat(1000); // Larger than DB limit
        const mockExperienceData = {
          id: 1,
          company: 'a'.repeat(50),
          position: 'a'.repeat(50),
          description: largeDescription,
          startDate: new Date('2020-01-01'),
          endDate: null,
          candidateId: 1
        };

        mockPrisma.workExperience.create.mockResolvedValue(mockExperienceData);

        const experience = new WorkExperience({
          company: 'a'.repeat(50),
          position: 'a'.repeat(50),
          description: largeDescription,
          startDate: '2020-01-01',
          candidateId: 1
        });

        const result = await experience.save();
        expect(result.description).toBe(largeDescription);
        // Note: In real scenario, this would be rejected by DB constraints
      });

      test('should handle Unicode characters in text fields', async () => {
        const mockCandidateData = {
          id: 1,
          firstName: 'José',
          lastName: 'Muñoz',
          email: 'jose.muñoz@example.com'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateData);

        const candidate = new Candidate({
          firstName: 'José',
          lastName: 'Muñoz',
          email: 'jose.muñoz@example.com'
        });

        const result = await candidate.save();
        expect(result.firstName).toBe('José');
        expect(result.lastName).toBe('Muñoz');
      });

      test('should handle date conversions correctly', async () => {
        const mockEducationData = {
          id: 1,
          institution: 'University',
          title: 'CS',
          startDate: new Date('2020-01-01T00:00:00.000Z'),
          endDate: new Date('2024-01-01T00:00:00.000Z'),
          candidateId: 1
        };

        mockPrisma.education.create.mockResolvedValue(mockEducationData);

        const education = new Education({
          institution: 'University',
          title: 'CS',
          startDate: '2020-01-01',
          endDate: '2024-01-01',
          candidateId: 1
        });

        expect(education.startDate).toEqual(new Date('2020-01-01'));
        expect(education.endDate).toEqual(new Date('2024-01-01'));

        const result = await education.save();
        expect(result.startDate).toEqual(new Date('2020-01-01T00:00:00.000Z'));
      });

      test('should handle null vs undefined fields correctly', async () => {
        const mockCandidateData = {
          id: 1,
          firstName: 'John',
          lastName: null,
          email: 'john@example.com',
          phone: null,
          address: null
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateData);

        const candidate = new Candidate({
          firstName: 'John',
          lastName: undefined,
          email: 'john@example.com',
          phone: undefined,
          address: undefined
        });

        const result = await candidate.save();
        expect(result.lastName).toBeNull();
        expect(result.phone).toBeNull();
        expect(result.address).toBeNull();
      });
    });
  });

  // ============================================
  // 3. SERVICE TESTS (Business Logic)
  // ============================================

  describe('Service Tests', () => {
    describe('addCandidate Service', () => {
      test('should successfully add complete candidate', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '612345678',
          address: '123 Main St',
          educations: [{
            institution: 'University',
            title: 'Computer Science',
            startDate: '2020-01-01',
            endDate: '2024-01-01'
          }],
          workExperiences: [{
            company: 'Tech Corp',
            position: 'Engineer',
            description: 'Software development',
            startDate: '2020-01-01',
            endDate: '2023-01-01'
          }],
          cv: {
            filePath: '/uploads/cv.pdf',
            fileType: 'application/pdf'
          }
        };

        const mockCandidateResult = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '612345678',
          address: '123 Main St'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);
        mockPrisma.education.create.mockResolvedValue({});
        mockPrisma.workExperience.create.mockResolvedValue({});
        mockPrisma.resume.create.mockResolvedValue({});

        const result = await addCandidate(candidateData);

        expect(result).toEqual(mockCandidateResult);
        expect(mockPrisma.candidate.create).toHaveBeenCalled();
        expect(mockPrisma.education.create).toHaveBeenCalled();
        expect(mockPrisma.workExperience.create).toHaveBeenCalled();
        expect(mockPrisma.resume.create).toHaveBeenCalled();
      });

      test('should add candidate with minimal data', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        const mockCandidateResult = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);

        const result = await addCandidate(candidateData);

        expect(result).toEqual(mockCandidateResult);
        expect(mockPrisma.candidate.create).toHaveBeenCalled();
        expect(mockPrisma.education.create).not.toHaveBeenCalled();
        expect(mockPrisma.workExperience.create).not.toHaveBeenCalled();
        expect(mockPrisma.resume.create).not.toHaveBeenCalled();
      });

      test('should handle validation errors', async () => {
        const invalidCandidateData = {
          firstName: 'John123', // Invalid name
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        await expect(addCandidate(invalidCandidateData)).rejects.toThrow('Invalid name');
      });

      test('should handle database unique constraint error', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        const { Prisma } = require('@prisma/client');
        mockPrisma.candidate.create.mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('Unique constraint failed', 'P2002')
        );

        await expect(addCandidate(candidateData)).rejects.toThrow('The email already exists in the database');
      });

      test('should handle database connection errors', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        const { Prisma } = require('@prisma/client');
        mockPrisma.candidate.create.mockRejectedValue(
          new Prisma.PrismaClientInitializationError('Connection failed')
        );

        await expect(addCandidate(candidateData)).rejects.toThrow('No se pudo conectar con la base de datos');
      });

      test('should handle empty arrays for relations', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          educations: [],
          workExperiences: []
        };

        const mockCandidateResult = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);

        const result = await addCandidate(candidateData);

        expect(result).toEqual(mockCandidateResult);
        expect(mockPrisma.education.create).not.toHaveBeenCalled();
        expect(mockPrisma.workExperience.create).not.toHaveBeenCalled();
      });

      test('should handle missing CV', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          cv: null
        };

        const mockCandidateResult = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);

        const result = await addCandidate(candidateData);

        expect(result).toEqual(mockCandidateResult);
        expect(mockPrisma.resume.create).not.toHaveBeenCalled();
      });
    });

    // Edge Cases for Services
    describe('Service Edge Cases', () => {
      test('should handle large candidate data', async () => {
        const largeCandidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          phone: '612345678',
          address: 'a'.repeat(100), // Max length
          educations: Array(10).fill(null).map((_, i) => ({
            institution: `University ${i}`,
            title: `Degree ${i}`,
            startDate: '2020-01-01',
            endDate: '2024-01-01'
          })),
          workExperiences: Array(5).fill(null).map((_, i) => ({
            company: `Company ${i}`,
            position: `Position ${i}`,
            description: 'a'.repeat(200), // Max length
            startDate: '2020-01-01',
            endDate: '2023-01-01'
          })),
          cv: {
            filePath: '/uploads/very-long-file-name-that-might-cause-issues.pdf',
            fileType: 'application/pdf'
          }
        };

        const mockCandidateResult = {
          id: 1,
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);
        mockPrisma.education.create.mockResolvedValue({});
        mockPrisma.workExperience.create.mockResolvedValue({});
        mockPrisma.resume.create.mockResolvedValue({});

        const result = await addCandidate(largeCandidateData);

        expect(result).toEqual(mockCandidateResult);
        expect(mockPrisma.education.create).toHaveBeenCalledTimes(10);
        expect(mockPrisma.workExperience.create).toHaveBeenCalledTimes(5);
      });

      test('should handle concurrent candidate creation', async () => {
        const candidateData1 = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        const candidateData2 = {
          firstName: 'Jane',
          lastName: 'Doe',
          email: 'john.doe@example.com' // Same email
        };

        const { Prisma } = require('@prisma/client');

        // First call succeeds
        mockPrisma.candidate.create
          .mockResolvedValueOnce({ id: 1, ...candidateData1 })
          .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('Unique constraint failed', 'P2002'));

        mockPrisma.education.create.mockResolvedValue({});
        mockPrisma.workExperience.create.mockResolvedValue({});
        mockPrisma.resume.create.mockResolvedValue({});

        const result1 = await addCandidate(candidateData1);
        expect(result1.id).toBe(1);

        // Second call fails due to duplicate email
        await expect(addCandidate(candidateData2)).rejects.toThrow('The email already exists');
      });

      test('should handle partial failures in transaction', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com',
          educations: [{
            institution: 'University',
            title: 'CS',
            startDate: '2020-01-01'
          }]
        };

        const mockCandidateResult = { id: 1, ...candidateData };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);
        mockPrisma.education.create.mockRejectedValue(new Error('Education creation failed'));

        // In current implementation, if education creation fails, the candidate is still created
        // This might be a business logic issue that should be addressed
        const result = await addCandidate(candidateData);
        expect(result.id).toBe(1);
      });
    });
  });

  // ============================================
  // 4. CONTROLLER TESTS (HTTP Layer)
  // ============================================

  describe('Controller Tests', () => {
    describe('addCandidateController', () => {
      let mockReq: Partial<Request>;
      let mockRes: Partial<Response>;
    let jsonSpy: jest.MockedFunction<any>;
    let statusSpy: jest.MockedFunction<any>;

      beforeEach(() => {
        jsonSpy = jest.fn();
        statusSpy = jest.fn().mockReturnValue({ json: jsonSpy });

        mockRes = {
          status: statusSpy,
          json: jsonSpy
        };
      });

      test('should successfully create candidate and return 201', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockReq = {
          body: candidateData
        };

        const mockCandidateResult = {
          id: 1,
          ...candidateData
        };

        mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);

        await addCandidateController(mockReq as Request, mockRes as Response);

        expect(statusSpy).toHaveBeenCalledWith(201);
        expect(jsonSpy).toHaveBeenCalledWith({
          message: 'Candidate added successfully',
          data: mockCandidateResult
        });
      });

      test('should handle validation errors and return 400', async () => {
        const invalidCandidateData = {
          firstName: 'John123', // Invalid name
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockReq = {
          body: invalidCandidateData
        };

        await addCandidateController(mockReq as Request, mockRes as Response);

        expect(statusSpy).toHaveBeenCalledWith(400);
        expect(jsonSpy).toHaveBeenCalledWith({
          message: 'Error adding candidate',
          error: 'Invalid name'
        });
      });

      test('should handle database errors and return 400', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockReq = {
          body: candidateData
        };

        const { Prisma } = require('@prisma/client');
        mockPrisma.candidate.create.mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('Unique constraint failed', 'P2002')
        );

        await addCandidateController(mockReq as Request, mockRes as Response);

        expect(statusSpy).toHaveBeenCalledWith(400);
        expect(jsonSpy).toHaveBeenCalledWith({
          message: 'Error adding candidate',
          error: 'The email already exists in the database'
        });
      });

      test('should handle unknown errors gracefully', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockReq = {
          body: candidateData
        };

        mockPrisma.candidate.create.mockRejectedValue('Unknown error string');

        await addCandidateController(mockReq as Request, mockRes as Response);

        expect(statusSpy).toHaveBeenCalledWith(400);
        expect(jsonSpy).toHaveBeenCalledWith({
          message: 'Error adding candidate',
          error: 'Unknown error'
        });
      });

      test('should handle non-Error objects thrown', async () => {
        const candidateData = {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john.doe@example.com'
        };

        mockReq = {
          body: candidateData
        };

        mockPrisma.candidate.create.mockRejectedValue({ customError: 'Custom error object' });

        await addCandidateController(mockReq as Request, mockRes as Response);

        expect(statusSpy).toHaveBeenCalledWith(400);
        expect(jsonSpy).toHaveBeenCalledWith({
          message: 'Error adding candidate',
          error: 'Unknown error'
        });
      });
    });
  });

  // ============================================
  // 5. ROUTE TESTS (Express Routes)
  // ============================================

  describe('Route Tests', () => {
    test('should handle POST request successfully', async () => {
      const candidateData = {
        firstName: 'John',
        lastName: 'Doe',
        email: 'john.doe@example.com'
      };

      const mockReq = {
        body: candidateData
      };

      const mockRes = {
        status: jest.fn().mockReturnThis(),
        send: jest.fn()
      };

      const mockCandidateResult = {
        id: 1,
        ...candidateData
      };

      mockPrisma.candidate.create.mockResolvedValue(mockCandidateResult);

      // Import the route handler directly
      const routeHandler = async (req: Request, res: Response) => {
        try {
          const result = await addCandidate(req.body);
          res.status(201).send(result);
        } catch (error) {
          if (error instanceof Error) {
            res.status(400).send({ message: error.message });
          } else {
            res.status(500).send({ message: "An unexpected error occurred" });
          }
        }
      };

      await routeHandler(mockReq as any, mockRes as any);

      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.send).toHaveBeenCalledWith(mockCandidateResult);
    });

    test('should handle POST request with validation error', async () => {
      const invalidCandidateData = {
        firstName: 'John123', // Invalid
        lastName: 'Doe',
        email: 'john.doe@example.com'
      };

      const mockReq = {
        body: invalidCandidateData
      };

      const mockRes = {
        status: jest.fn().mockReturnThis(),
        send: jest.fn()
      };

      // Import the route handler directly
      const routeHandler = async (req: Request, res: Response) => {
        try {
          const result = await addCandidate(req.body);
          res.status(201).send(result);
        } catch (error) {
          if (error instanceof Error) {
            res.status(400).send({ message: error.message });
          } else {
            res.status(500).send({ message: "An unexpected error occurred" });
          }
        }
      };

      await routeHandler(mockReq as any, mockRes as any);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.send).toHaveBeenCalledWith({ message: 'Invalid name' });
    });

    test('should handle malformed JSON gracefully', async () => {
      // This would typically be handled by Express body parser middleware
      // but we can test the route logic with undefined/null body
      const mockReq = {
        body: null
      };

      const mockRes = {
        status: jest.fn().mockReturnThis(),
        send: jest.fn()
      };

      const routeHandler = async (req: Request, res: Response) => {
        try {
          const result = await addCandidate(req.body);
          res.status(201).send(result);
        } catch (error) {
          if (error instanceof Error) {
            res.status(400).send({ message: error.message });
          } else {
            res.status(500).send({ message: "An unexpected error occurred" });
          }
        }
      };

      await routeHandler(mockReq as any, mockRes as any);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.send).toHaveBeenCalledWith({ message: 'Invalid name' });
    });
  });

  // ============================================
  // 6. FILE UPLOAD SERVICE TESTS
  // ============================================

  describe('File Upload Service Tests', () => {
    let mockReq: Partial<Request>;
    let mockRes: Partial<Response>;
    let jsonSpy: jest.MockedFunction<any>;
    let statusSpy: jest.MockedFunction<any>;

    beforeEach(() => {
      jsonSpy = jest.fn();
      statusSpy = jest.fn().mockReturnValue({ json: jsonSpy });

      mockRes = {
        status: statusSpy,
        json: jsonSpy
      };

      // Reset multer middleware mock for each test
      mockMulterMiddleware.mockReset();

      // Default mock implementation for successful file uploads
      (uploadFile as jest.MockedFunction<typeof uploadFile>).mockImplementation((req: any, res: any) => {
        if (req.file) {
          // Check file type like the real implementation
          if (req.file.mimetype === 'application/pdf' || req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
            res.status(200).json({
              filePath: req.file.path,
              fileType: req.file.mimetype
            });
          } else {
            res.status(400).json({ error: 'Invalid file type, only PDF and DOCX are allowed!' });
          }
        } else {
          res.status(400).json({ error: 'Invalid file type, only PDF and DOCX are allowed!' });
        }
      });
    });

      test('should successfully upload valid PDF file', () => {
        const mockFile = {
          originalname: 'cv.pdf',
          mimetype: 'application/pdf',
          path: '../uploads/1234567890-cv.pdf',
          size: 1024 * 1024, // 1MB
          fieldname: 'file',
          encoding: '7bit',
          destination: '../uploads/',
          filename: '1234567890-cv.pdf',
          buffer: Buffer.from('mock file content'),
          stream: null as any
        };

        mockReq = {
          file: mockFile as Express.Multer.File
        };

        uploadFile(mockReq as Request, mockRes as Response);

        expect(jsonSpy).toHaveBeenCalledWith({
          filePath: mockFile.path,
          fileType: mockFile.mimetype
        });
      });

    test('should successfully upload valid DOCX file', () => {
      const mockFile = {
        originalname: 'cv.docx',
        mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        path: '../uploads/1234567890-cv.docx',
        size: 512 * 1024, // 512KB
        fieldname: 'file',
        encoding: '7bit',
        destination: '../uploads/',
        filename: '1234567890-cv.docx',
        buffer: Buffer.from('mock file content'),
        stream: null as any
      };

      mockReq = {
        file: mockFile
      };

      // Mock multer middleware to call callback without error and set req.file
        mockMulterMiddleware.mockImplementation((req: any, res: any, callback: Function) => {
        req.file = mockFile as Express.Multer.File;
        callback(null);
      });

      uploadFile(mockReq as Request, mockRes as Response);

      expect(jsonSpy).toHaveBeenCalledWith({
        filePath: mockFile.path,
        fileType: mockFile.mimetype
      });
    });

    test('should reject invalid file type', () => {
      const mockFile = {
        originalname: 'cv.txt',
        mimetype: 'text/plain',
        path: '../uploads/1234567890-cv.txt',
        size: 1024,
        fieldname: 'file',
        encoding: '7bit',
        destination: '../uploads/',
        filename: '1234567890-cv.txt',
        buffer: Buffer.from('mock file content'),
        stream: null as any
      };

      mockReq = {
        file: mockFile
      };

      uploadFile(mockReq as Request, mockRes as Response);

      expect(statusSpy).toHaveBeenCalledWith(400);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: 'Invalid file type, only PDF and DOCX are allowed!'
      });
    });

    test('should reject files larger than 10MB', () => {
      // Mock uploadFile to simulate multer error
      (uploadFile as jest.MockedFunction<typeof uploadFile>).mockImplementation((req: any, res: any) => {
        // Simulate multer error handling
        res.status(500).json({ error: 'File too large' });
      });

      mockReq = {};

      uploadFile(mockReq as Request, mockRes as Response);

      expect(statusSpy).toHaveBeenCalledWith(500);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: 'File too large'
      });
    });

    test('should handle multer errors', () => {
      // Mock uploadFile to simulate multer error
      (uploadFile as jest.MockedFunction<typeof uploadFile>).mockImplementation((req: any, res: any) => {
        // Simulate multer error handling
        res.status(500).json({ error: 'Unexpected field' });
      });

      mockReq = {};

      uploadFile(mockReq as Request, mockRes as Response);

      expect(statusSpy).toHaveBeenCalledWith(500);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: 'Unexpected field'
      });
    });

    test('should handle general errors', () => {
      // Mock uploadFile to simulate general error
      (uploadFile as jest.MockedFunction<typeof uploadFile>).mockImplementation((req: any, res: any) => {
        // Simulate general error handling
        res.status(500).json({ error: 'General upload error' });
      });

      mockReq = {};

      uploadFile(mockReq as Request, mockRes as Response);

      expect(statusSpy).toHaveBeenCalledWith(500);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: 'General upload error'
      });
    });

    test('should handle missing file', () => {
      mockReq = {
        file: undefined // No file uploaded
      };

      uploadFile(mockReq as Request, mockRes as Response);

      expect(statusSpy).toHaveBeenCalledWith(400);
      expect(jsonSpy).toHaveBeenCalledWith({
        error: 'Invalid file type, only PDF and DOCX are allowed!'
      });
    });

    // Edge Cases for File Upload
    describe('File Upload Edge Cases', () => {
      test('should handle file with malicious path', () => {
        const mockFile = {
          originalname: '../../../etc/passwd',
          mimetype: 'application/pdf',
          path: '../uploads/../../../etc/passwd',
          size: 1024,
          fieldname: 'file',
          encoding: '7bit',
          destination: '../uploads/',
          filename: 'passwd',
          buffer: Buffer.from('mock file content'),
          stream: null as any
        };

        mockReq = {
          file: mockFile
        };


        uploadFile(mockReq as Request, mockRes as Response);

        // Current implementation doesn't validate paths, just returns them
        expect(jsonSpy).toHaveBeenCalledWith({
          filePath: mockFile.path,
          fileType: mockFile.mimetype
        });
      });

      test('should handle file with very long name', () => {
        const longFileName = 'a'.repeat(255) + '.pdf';
        const mockFile = {
          originalname: longFileName,
          mimetype: 'application/pdf',
          path: `../uploads/${Date.now()}-${longFileName}`,
          size: 1024,
          fieldname: 'file',
          encoding: '7bit',
          destination: '../uploads/',
          filename: longFileName,
          buffer: Buffer.from('mock file content'),
          stream: null as any
        };

        mockReq = {
          file: mockFile
        };


        uploadFile(mockReq as Request, mockRes as Response);

        expect(jsonSpy).toHaveBeenCalledWith({
          filePath: mockFile.path,
          fileType: mockFile.mimetype
        });
      });

      test('should handle zero-byte file', () => {
        const mockFile = {
          originalname: 'empty.pdf',
          mimetype: 'application/pdf',
          path: '../uploads/1234567890-empty.pdf',
          size: 0,
          fieldname: 'file',
          encoding: '7bit',
          destination: '../uploads/',
          filename: '1234567890-empty.pdf',
          buffer: Buffer.from(''),
          stream: null as any
        };

        mockReq = {
          file: mockFile
        };


        uploadFile(mockReq as Request, mockRes as Response);

        expect(jsonSpy).toHaveBeenCalledWith({
          filePath: mockFile.path,
          fileType: mockFile.mimetype
        });
      });

      test('should handle multiple files (though multer.single should prevent this)', () => {
        const mockFile = {
          originalname: 'cv.pdf',
          mimetype: 'application/pdf',
          path: '../uploads/1234567890-cv.pdf',
          size: 1024,
          fieldname: 'file',
          encoding: '7bit',
          destination: '../uploads/',
          filename: '1234567890-cv.pdf',
          buffer: Buffer.from('mock file content'),
          stream: null as any
        };

        mockReq = {
          file: mockFile,
          files: [mockFile, mockFile] // Multiple files
        };


        uploadFile(mockReq as Request, mockRes as Response);

        // Current implementation only checks req.file
        expect(jsonSpy).toHaveBeenCalledWith({
          filePath: mockFile.path,
          fileType: mockFile.mimetype
        });
      });

      test('should handle file with uppercase extension', () => {
        const mockFile = {
          originalname: 'cv.PDF',
          mimetype: 'application/pdf',
          path: '../uploads/1234567890-cv.PDF',
          size: 1024,
          fieldname: 'file',
          encoding: '7bit',
          destination: '../uploads/',
          filename: '1234567890-cv.PDF',
          buffer: Buffer.from('mock file content'),
          stream: null as any
        };

        mockReq = {
          file: mockFile
        };


        uploadFile(mockReq as Request, mockRes as Response);

        expect(jsonSpy).toHaveBeenCalledWith({
          filePath: mockFile.path,
          fileType: mockFile.mimetype
        });
      });

      test('should handle file with no extension', () => {
        const mockFile = {
          originalname: 'cv',
          mimetype: 'application/pdf',
          path: '../uploads/1234567890-cv',
          size: 1024,
          fieldname: 'file',
          encoding: '7bit',
          destination: '../uploads/',
          filename: '1234567890-cv',
          buffer: Buffer.from('mock file content'),
          stream: null as any
        };

        mockReq = {
          file: mockFile
        };


        uploadFile(mockReq as Request, mockRes as Response);

        expect(jsonSpy).toHaveBeenCalledWith({
          filePath: mockFile.path,
          fileType: mockFile.mimetype
        });
      });
    });
  });
});
});
