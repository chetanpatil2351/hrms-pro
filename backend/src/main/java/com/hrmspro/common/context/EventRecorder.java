package com.hrmspro.common.context;

import org.springframework.stereotype.Component;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Simple event recorder used in tests and runtime to capture ordered events.
 * This implementation stores events in a thread‑safe list and provides utility
 * methods for inspection and clearing. It is deliberately lightweight – the
 * production code can replace it with a more sophisticated implementation if
 * needed.
 */
@Component
public class EventRecorder {
    private final List<String> events = Collections.synchronizedList(new ArrayList<>());

    /** Record an event name. */
    public void record(String event) {
        events.add(event);
    }

    /** Return an immutable copy of the recorded events. */
    public List<String> getEvents() {
        synchronized (events) {
            return List.copyOf(events);
        }
    }

    /** Clear all recorded events (useful for test setup). */
    public void clear() {
        events.clear();
    }
}
