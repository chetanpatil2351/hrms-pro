package com.hrmspro.modules.performance.controller;

import com.hrmspro.modules.performance.dto.*;
import com.hrmspro.modules.performance.service.ReviewCycleService;
import com.hrmspro.util.ApiResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/performance/review-cycles")
public class ReviewCycleController {

    @Autowired
    private ReviewCycleService reviewCycleService;

    @PostMapping
    public ApiResponse<ReviewCycleResponse> createCycle(@RequestBody ReviewCycleCreateRequest request) {
        return ApiResponse.success(reviewCycleService.createReviewCycle(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<ReviewCycleResponse> updateCycle(@PathVariable UUID id, @RequestBody ReviewCycleUpdateRequest request) {
        request.setId(id);
        return ApiResponse.success(reviewCycleService.updateReviewCycle(request));
    }

    @GetMapping("/{id}")
    public ApiResponse<ReviewCycleResponse> getCycle(@PathVariable UUID id) {
        return ApiResponse.success(reviewCycleService.getReviewCycle(id));
    }

    @GetMapping
    public ApiResponse<Page<ReviewCycleResponse>> listCycles(Pageable pageable) {
        return ApiResponse.success(reviewCycleService.listReviewCycles(pageable));
    }
}
