package com.hrmspro.modules.performance.controller;

import com.hrmspro.modules.performance.dto.*;
import com.hrmspro.modules.performance.service.FeedbackService;
import com.hrmspro.util.ApiResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/performance/feedback")
public class FeedbackController {

    @Autowired
    private FeedbackService feedbackService;

    @PostMapping
    public ApiResponse<FeedbackResponse> createFeedback(@RequestBody FeedbackCreateRequest request) {
        return ApiResponse.success(feedbackService.createFeedback(request));
    }

    @GetMapping("/{id}")
    public ApiResponse<FeedbackResponse> getFeedback(@PathVariable UUID id) {
        return ApiResponse.success(feedbackService.getFeedback(id));
    }

    @GetMapping
    public ApiResponse<Page<FeedbackResponse>> listFeedback(Pageable pageable) {
        return ApiResponse.success(feedbackService.listFeedback(pageable));
    }
}
