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
@RequestMapping("/api/v1/performance/kpis")
public class KpiController {

    @Autowired
    private KpiService kpiService;

    @PostMapping
    public ApiResponse<KpiResponse> createKpi(@RequestBody KpiCreateRequest request) {
        return ApiResponse.success(kpiService.createKpi(request));
    }

    @PutMapping("/{id}")
    public ApiResponse<KpiResponse> updateKpi(@PathVariable UUID id, @RequestBody KpiUpdateRequest request) {
        request.setId(id);
        return ApiResponse.success(kpiService.updateKpi(request));
    }

    @GetMapping("/{id}")
    public ApiResponse<KpiResponse> getKpi(@PathVariable UUID id) {
        return ApiResponse.success(kpiService.getKpi(id));
    }

    @GetMapping
    public ApiResponse<Page<KpiResponse>> listKpis(Pageable pageable) {
        return ApiResponse.success(kpiService.listKpis(pageable));
    }
}
