package com.hrmspro.modules.performance.controller;

import com.hrmspro.modules.performance.dto.*;
import com.hrmspro.modules.performance.service.PerformanceReviewService;
import com.hrmspro.util.ApiResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/performance/reviews")
public class PerformanceReviewController {

    @Autowired
    private PerformanceReviewService performanceReviewService;

    @PostMapping
    public ApiResponse<PerformanceReviewResponse> createReview(@RequestBody PerformanceReviewCreateRequest request) {
        return ApiResponse.success(performanceReviewService.createReview(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<PerformanceReviewResponse> updateReview(@PathVariable UUID id, @RequestBody PerformanceReviewUpdateRequest request) {
        request.setId(id);
        return ApiResponse.success(performanceReviewService.updateReview(request));
    }

    @GetMapping("/{id}")
    public ApiResponse<PerformanceReviewResponse> getReview(@PathVariable UUID id) {
        return ApiResponse.success(performanceReviewService.getReview(id));
    }

    @GetMapping
    public ApiResponse<Page<PerformanceReviewResponse>> listReviews(Pageable pageable) {
        return ApiResponse.success(performanceReviewService.listReviews(pageable));
    }
}
