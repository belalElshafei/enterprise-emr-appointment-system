import { Department } from '../models/department.model.js';

class DepartmentService {
  async getAllDepartments() {
    return Department.find({ isActive: true })
      .sort({ name: 1 })
      .lean();
  }
}

export const departmentService = new DepartmentService();
