package com.hrmspro.modules.rbac;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PermissionRepository extends JpaRepository<Permission, UUID> {
    List<Permission> findAllByOrderByModuleAscCodeAsc();
    Optional<Permission> findByCode(String code);
    List<Permission> findByModule(String module);
    List<Permission> findByIdIn(List<UUID> ids);
}
