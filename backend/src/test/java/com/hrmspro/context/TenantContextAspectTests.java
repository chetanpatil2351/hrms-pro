package com.hrmspro.context;

import com.hrmspro.common.context.EventRecorder;
import com.hrmspro.common.context.RlsContextService;
import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.context.TenantContextAspect;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionException;
import org.springframework.transaction.annotation.EnableTransactionManagement;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.core.Ordered;
import org.springframework.transaction.config.TransactionManagementConfigUtils;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = {TenantContextAspectTests.TestConfig.class, TenantContextAspect.class})
@ActiveProfiles("test")
class TenantContextAspectTests {

    @Configuration
    @EnableTransactionManagement(order = Ordered.LOWEST_PRECEDENCE - 1)
    @EnableAspectJAutoProxy
    static class TestConfig {
        @Bean
        public PlatformTransactionManager transactionManager() {
            return new AbstractPlatformTransactionManager() {
                @Override
                protected Object doGetTransaction() throws TransactionException { return new Object(); }
                @Override
                protected void doBegin(Object transaction, TransactionDefinition definition) {}
                @Override
                protected void doCommit(DefaultTransactionStatus status) {}
                @Override
                protected void doRollback(DefaultTransactionStatus status) {}
            };
        }
        @Bean
        public TransactionTemplate transactionTemplate(PlatformTransactionManager tm) { return new TransactionTemplate(tm); }
        @Bean
        public TestService testService() { return new TestService(); }
        @Bean
        public EventRecorder eventRecorder() { return new EventRecorder(); }
    }

    static class TestService {
        @Autowired
        private EventRecorder eventRecorder;
        @Transactional
        public String doWork() {
            if (!TransactionSynchronizationManager.isActualTransactionActive()) {
                throw new IllegalStateException("No active transaction");
            }
            eventRecorder.record("business");
            return "ok";
        }
    }

    @Autowired private TestService testService;
    @Autowired private EventRecorder eventRecorder;
    @Autowired private org.springframework.context.ApplicationContext applicationContext;
    @Autowired private TransactionTemplate transactionTemplate;

    @MockBean private EntityManager entityManager;
    @MockBean private RlsContextService rlsContextService;

    @BeforeEach
    void setUp() { TenantContext.clear(); eventRecorder.clear(); }

    @Test
    void whenTenantIdPresent_andSetConfigSucceeds_thenMethodExecutes() {
        TenantContext.setTenantId(java.util.UUID.randomUUID());
        Mockito.doAnswer(inv -> { eventRecorder.record("tenantSet"); return null; })
                .when(rlsContextService).setTenantId(Mockito.any());
        assertDoesNotThrow(() -> {
            String result = testService.doWork();
            assertEquals("ok", result);
        });
        assertEquals(java.util.List.of("tenantSet", "business"), eventRecorder.getEvents());
    }

    @Test
    void whenTenantIdPresent_andSetConfigFails_thenExceptionPropagatesAndTransactionRollsBack() {
        // Verify that a failure in set_config causes the transaction to be rolled back.
        TenantContext.setTenantId(java.util.UUID.randomUUID());
        Mockito.doThrow(new RuntimeException("set_config failed")).when(rlsContextService).setTenantId(Mockito.any());
        java.util.concurrent.atomic.AtomicReference<Integer> syncStatus = new java.util.concurrent.atomic.AtomicReference<>(org.springframework.transaction.support.TransactionSynchronization.STATUS_UNKNOWN);
        RuntimeException ex = assertThrows(RuntimeException.class, () -> {
            transactionTemplate.execute(status -> {
                // Register a synchronization to capture the transaction completion status.
                org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override public void afterCompletion(int status) { syncStatus.set(status); }
                    // No‑op other callbacks
                    @Override public void beforeCommit(boolean readOnly) {}
                    @Override public void beforeCompletion() {}
                    @Override public void flush() {}
                    @Override public void resume() {}
                    @Override public void suspend() {}
                });
                testService.doWork();
                return null;
            });
        });
        assertTrue(ex.getMessage().contains("set_config failed"));
        assertEquals(org.springframework.transaction.support.TransactionSynchronization.STATUS_ROLLED_BACK, syncStatus.get(), "Transaction should be rolled back on failure");
    }

    @Test
    void transactionAdvisorOrderIsCorrect() {
        Object advisor = applicationContext.getBean(TransactionManagementConfigUtils.TRANSACTION_ADVISOR_BEAN_NAME);
        assertTrue(advisor instanceof Ordered);
        int order = ((Ordered) advisor).getOrder();
        assertEquals(Ordered.LOWEST_PRECEDENCE - 1, order,
                "Transaction advisor order should be LOWEST_PRECEDENCE - 1");
    }
}
