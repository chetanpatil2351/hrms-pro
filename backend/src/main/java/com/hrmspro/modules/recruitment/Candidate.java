package com.hrmspro.modules.recruitment;

import com.hrmspro.common.base.BaseTenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.*;

@Getter
@Setter
@Entity
@Table(name = "candidates")
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Candidate extends BaseTenantEntity {

    @Column(name = "email", nullable = false, length = 255)
    private String email;

    @Column(name = "first_name", nullable = false, length = 100)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 100)
    private String lastName;

    @Column(name = "phone", length = 50)
    private String phone;

    @Column(name = "resume_url", columnDefinition = "TEXT")
    private String resumeUrl;
}
