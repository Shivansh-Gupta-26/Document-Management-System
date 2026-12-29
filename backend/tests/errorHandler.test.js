process.env.NODE_ENV = 'test';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { notFound, errorHandler } = require('../middleware/errorHandler');
const AppError = require('../utils/AppError');

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe('errorHandler middleware unit tests', () => {
  it('notFound forwards a 404 AppError', () => {
    let forwarded = null;
    notFound({ method: 'GET', originalUrl: '/api/missing' }, {}, (err) => {
      forwarded = err;
    });
    assert.ok(forwarded instanceof AppError);
    assert.equal(forwarded.statusCode, 404);
    assert.equal(forwarded.code, 'NOT_FOUND');
    assert.ok(forwarded.message.includes('/api/missing'));
  });

  it('handles AppError with statusCode, code, and details', () => {
    const res = createMockRes();
    const err = new AppError('Forbidden origin', 403, 'CORS_DENIED', { origin: 'https://evil.test' });
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.success, false);
    assert.equal(res.body.code, 'CORS_DENIED');
    assert.deepEqual(res.body.details, { origin: 'https://evil.test' });
  });

  it('maps Mongoose CastError to 400 INVALID_ID', () => {
    const res = createMockRes();
    const err = { name: 'CastError', path: '_id', message: 'Cast failed' };
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.code, 'INVALID_ID');
  });

  it('maps duplicate key error (11000) to 409 DUPLICATE_KEY', () => {
    const res = createMockRes();
    const err = { code: 11000, keyValue: { email: 'a@b.com' }, message: 'Duplicate' };
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.code, 'DUPLICATE_KEY');
    assert.ok(res.body.message.includes('email'));
  });

  it('maps Mongoose ValidationError to 400 VALIDATION_ERROR', () => {
    const res = createMockRes();
    const err = {
      name: 'ValidationError',
      errors: {
        name: { message: 'Name is required' },
        email: { message: 'Email is invalid' },
      },
    };
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.code, 'VALIDATION_ERROR');
    assert.ok(res.body.message.includes('Name is required'));
    assert.ok(res.body.message.includes('Email is invalid'));
  });

  it('maps JWT errors to 401 responses', () => {
    const resInvalid = createMockRes();
    errorHandler({ name: 'JsonWebTokenError' }, {}, resInvalid, () => {});
    assert.equal(resInvalid.statusCode, 401);
    assert.equal(resInvalid.body.code, 'INVALID_TOKEN');

    const resExpired = createMockRes();
    errorHandler({ name: 'TokenExpiredError' }, {}, resExpired, () => {});
    assert.equal(resExpired.statusCode, 401);
    assert.equal(resExpired.body.code, 'TOKEN_EXPIRED');
  });
});
