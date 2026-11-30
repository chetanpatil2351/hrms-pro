package com.hrmspro.modules.recruitment;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface InterviewFeedbackRepository extends JpaRepository<InterviewFeedback, UUID> {

    Optional<InterviewFeedback> findByIdAndTenantId(UUID id, UUID tenantId);

    List<InterviewFeedback> findByTenantIdAndInterviewIdOrderByCreatedAtDesc(UUID tenantId, UUID interviewId);

    Page<InterviewFeedback> findByTenantIdAndInterviewId(UUID tenantId, UUID interviewId, Pageable pageable);

    long countByTenantIdAndInterviewId(UUID tenantId, UUID interviewId);

    boolean existsByTenantIdAndInterviewId(UUID tenantId, UUID interviewId);

    @Query("SELECT AVG(f.rating) FROM InterviewFeedback f WHERE f.tenantId = :tenantId AND f.interview.id = :interviewId AND f.rating IS NOT NULL")
    Double findAverageRatingByTenantIdAndInterviewId(@Param("tenantId") UUID tenantId, @Param("interviewId") UUID interviewId);
}
