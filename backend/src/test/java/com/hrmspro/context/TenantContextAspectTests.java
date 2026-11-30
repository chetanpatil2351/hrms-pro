package com.hrmspro.context;

import com.hrmspro.common.context.TenantContext;
import com.hrmspro.common.context.TenantContextAspect;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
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
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.config.TransactionManagementConfigUtils;
import org.springframework.transaction.support.TransactionSynchronization;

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
            AbstractPlatformTransactionManager txManager = new AbstractPlatformTransactionManager() {
                @Override
                protected Object doGetTransaction() throws TransactionException {
                    return new Object();
                }

                @Override
                protected void doBegin(Object transaction, TransactionDefinition definition) throws TransactionException {
                    // No-op in-memory transaction begin
                }

                @Override
                protected void doCommit(DefaultTransactionStatus status) throws TransactionException {
                    // No-op in-memory transaction commit
                }

                @Override
                protected void doRollback(DefaultTransactionStatus status) throws TransactionException {
                    // No-op in-memory transaction rollback
                }
            };
            txManager.setTransactionSynchronization(AbstractPlatformTransactionManager.SYNCHRONIZATION_ALWAYS);
            return txManager;
        }

        @Bean
        public TransactionTemplate transactionTemplate(PlatformTransactionManager transactionManager) {
            return new TransactionTemplate(transactionManager);
        }

        @Bean
        public TestService testService() {
            return new TestService();
        }

        // Provide a simple EventRecorder bean for the test context
        @Bean
        public com.hrmspro.common.context.EventRecorder eventRecorder() {
            return new com.hrmspro.common.context.EventRecorder();
        }
    }

    static class TestService {
    @Autowired
    private com.hrmspro.common.context.EventRecorder eventRecorder;
        @Transactional
        public String doWork() {
            // dummy business logic; could be anything
            if (!TransactionSynchronizationManager.isActualTransactionActive()) {
                throw new IllegalStateException("No active transaction");
            }
            eventRecorder.record("business");
            return "ok";
        }
    }

    @Autowired
    private TestService testService;

    @MockBean
    private EntityManager entityManager;

    @Autowired
    private com.hrmspro.common.context.EventRecorder eventRecorder;

    @Autowired
    private org.springframework.context.ApplicationContext applicationContext;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @BeforeEach
    void setUp() {
        TenantContext.clear(); // ensure no leftover tenant
        eventRecorder.clear();
    }

    @Test
    void whenTenantIdPresent_andSetConfigSucceeds_thenMethodExecutes() {
        // Arrange
        TenantContext.setTenantId(java.util.UUID.randomUUID());
        Query mockQuery = Mockito.mock(Query.class);
        Mockito.when(entityManager.createNativeQuery(Mockito.anyString()))
                .thenReturn(mockQuery);
        Mockito.when(mockQuery.setParameter(Mockito.eq("tenantId"), Mockito.any()))
                .thenReturn(mockQuery);
        Mockito.when(mockQuery.getSingleResult()).thenReturn(1L);
        // Record tenantSet after successful set_config
        Mockito.doAnswer(invocation -> {
            eventRecorder.record("tenantSet");
            return 1L;
        }).when(mockQuery).getSingleResult();

        // Act & Assert
        assertDoesNotThrow(() -> {
            String result = testService.doWork();
            assertEquals("ok", result);
        });
        // Verify event order: tenantSet then business
        assertEquals(java.util.List.of("tenantSet", "business"), eventRecorder.getEvents());
    }

    @Test
    void whenTenantIdPresent_andSetConfigFails_thenExceptionPropagatesAndTransactionRollsBack() {
        // Arrange
        TenantContext.setTenantId(java.util.UUID.randomUUID());
        Query mockQuery = Mockito.mock(Query.class);
        Mockito.when(entityManager.createNativeQuery(Mockito.anyString()))
                .thenReturn(mockQuery);
        Mockito.when(mockQuery.setParameter(Mockito.eq("tenantId"), Mockito.any()))
                .thenReturn(mockQuery);
        Mockito.when(mockQuery.getSingleResult())
                .thenThrow(new RuntimeException("set_config failed"));

        // Register synchronization within an active transaction and verify rollback on failure
        java.util.concurrent.atomic.AtomicBoolean rolledBack = new java.util.concurrent.atomic.AtomicBoolean(false);

        // Act & Assert
        RuntimeException ex = assertThrows(RuntimeException.class, () ->
                transactionTemplate.execute(status -> {
                    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                        @Override
                        public void afterCompletion(int completionStatus) {
                            if (completionStatus == TransactionSynchronization.STATUS_ROLLED_BACK) {
                                rolledBack.set(true);
                            }
                        }
                    });
                    return testService.doWork();
                }));
        assertTrue(ex.getMessage().contains("set_config failed"));
        // Verify rollback occurred
        assertTrue(rolledBack.get(), "Transaction should have been rolled back");
    }

    @Test
    void transactionAdvisorOrderIsCorrect() {
        // Retrieve the transaction advisor bean by its known name
        Object advisor = applicationContext.getBean(TransactionManagementConfigUtils.TRANSACTION_ADVISOR_BEAN_NAME);
        assertTrue(advisor instanceof Ordered, "Advisor should implement Ordered");
        int order = ((Ordered) advisor).getOrder();
        // Expected order is LOWEST_PRECEDENCE - 1 according to Spring documentation
        assertEquals(Ordered.LOWEST_PRECEDENCE - 1, order,
                "Transaction advisor order should be LOWEST_PRECEDENCE - 1");
    }
}
