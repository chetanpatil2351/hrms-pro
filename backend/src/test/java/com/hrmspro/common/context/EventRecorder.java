package com.hrmspro.common.context;

import org.springframework.stereotype.Component;
import java.util.Collections;
import java.util.List;
import java.util.ArrayList;

/**
 * Simple thread‑safe recorder used by tests to capture the order of events
 * inside {@link TenantContextAspect} and the business service.
 */
@Component
public class EventRecorder {
    private final List<String> events = Collections.synchronizedList(new ArrayList<>());

    public void record(String name) {
        events.add(name);
    }

    public List<String> getEvents() {
        return events;
    }

    public void clear() {
        events.clear();
    }
}
