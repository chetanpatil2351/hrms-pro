package com.hrmspro.modules.tenant;

import com.hrmspro.common.exception.ResourceNotFoundException;
import com.hrmspro.modules.tenant.dto.DepartmentDto;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class DepartmentService {

    private final DepartmentRepository departmentRepository;
    private final BranchRepository branchRepository;

    @Transactional
    public DepartmentDto createDepartment(UUID tenantId, DepartmentDto request) {
        Branch branch = null;
        if (request.getBranchId() != null) {
            branch = branchRepository.findById(request.getBranchId())
                    .filter(b -> b.getTenantId().equals(tenantId))
                    .orElseThrow(() -> new IllegalArgumentException("Branch does not belong to this company"));
        }
        Department department = Department.builder()
                .branch(branch)
                .name(request.getName().trim())
                .code(request.getCode().trim().toUpperCase())
                .isActive(request.getActive() != null ? request.getActive() : true)
                .build();
        department.setTenantId(tenantId);
        department = departmentRepository.save(department);
        return mapToDepartmentDto(department);
    }

    @Transactional
    public List<DepartmentDto> getDepartments(UUID tenantId) {
        return departmentRepository.findByTenantId(tenantId)
                .stream()
                .map(this::mapToDepartmentDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public DepartmentDto getDepartmentById(UUID tenantId, UUID deptId) {
        Department dept = departmentRepository.findById(deptId)
                .filter(d -> d.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found in this company"));
        return mapToDepartmentDto(dept);
    }

    @Transactional
    public DepartmentDto updateDepartment(UUID tenantId, UUID deptId, DepartmentDto request) {
        Department dept = departmentRepository.findById(deptId)
                .filter(d -> d.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found in this company"));
        if (request.getBranchId() != null) {
            Branch branch = branchRepository.findById(request.getBranchId())
                    .filter(b -> b.getTenantId().equals(tenantId))
                    .orElseThrow(() -> new IllegalArgumentException("Branch does not belong to this company"));
            dept.setBranch(branch);
        } else {
            dept.setBranch(null);
        }
        dept.setName(request.getName().trim());
        dept.setCode(request.getCode().trim().toUpperCase());
        if (request.getActive() != null) {
            dept.setIsActive(request.getActive());
        }
        dept = departmentRepository.save(dept);
        return mapToDepartmentDto(dept);
    }

    @Transactional
    public DepartmentDto updateDepartmentStatus(UUID tenantId, UUID deptId, boolean active) {
        Department dept = departmentRepository.findById(deptId)
                .filter(d -> d.getTenantId().equals(tenantId))
                .orElseThrow(() -> new ResourceNotFoundException("Department not found in this company"));
        dept.setIsActive(active);
        dept = departmentRepository.save(dept);
        return mapToDepartmentDto(dept);
    }

    private DepartmentDto mapToDepartmentDto(Department department) {
        DepartmentDto dto = new DepartmentDto();
        dto.setId(department.getId());
        dto.setTenantId(department.getTenantId());
        if (department.getBranch() != null) {
            dto.setBranchId(department.getBranch().getId());
        }
        dto.setName(department.getName());
        dto.setCode(department.getCode());
        dto.setActive(department.getIsActive());
        return dto;
    }
}
