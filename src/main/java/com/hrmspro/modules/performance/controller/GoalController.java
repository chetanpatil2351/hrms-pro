package com.hrmspro.modules.performance.controller;

import com.hrmspro.modules.performance.dto.*;
import com.hrmspro.modules.performance.service.*;
import com.hrmspro.util.ApiResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/performance/goals")
public class GoalController {

    @Autowired
    private GoalService goalService;

    @PostMapping
    public ApiResponse<GoalResponse> createGoal(@RequestBody GoalCreateRequest request) {
        return ApiResponse.success(goalService.createGoal(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<GoalResponse> updateGoal(@PathVariable UUID id, @RequestBody GoalUpdateRequest request) {
        request.setId(id);
        return ApiResponse.success(goalService.updateGoal(request));
    }

    @GetMapping("/{id}")
    public ApiResponse<GoalResponse> getGoal(@PathVariable UUID id) {
        return ApiResponse.success(goalService.getGoal(id));
    }

    @GetMapping
    public ApiResponse<Page<GoalResponse>> listGoals(Pageable pageable) {
        return ApiResponse.success(goalService.listGoals(pageable));
    }
}
