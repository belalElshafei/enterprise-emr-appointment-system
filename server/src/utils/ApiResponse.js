export class ApiResponse {
  constructor(statusCode, message = 'Success', data = {}, meta = {}) {
    this.statusCode = statusCode;
    this.success = statusCode < 400;
    this.message = message;
    this.data = data;
    this.meta = meta;
  }

  static ok(res, message = 'Success', data = {}, meta = {}) {
    return res.status(200).json({
      success: true,
      message,
      data,
      meta,
    });
  }

  static created(res, message = 'Resource created successfully', data = {}, meta = {}) {
    return res.status(201).json({
      success: true,
      message,
      data,
      meta,
    });
  }
}
