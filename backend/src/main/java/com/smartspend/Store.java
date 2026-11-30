package com.smartspend;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityNotFoundException;
import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

@Repository
class Store {
    private final EntityManager em;

    Store(EntityManager em) {
        this.em = em;
    }

    <T extends Row> List<T> list(Class<T> type, String clause, Object... values) {
        var query = em.createQuery("select r from " + type.getSimpleName() + " r where " + clause, type);
        for (int i = 0; i < values.length; i++) {
            query.setParameter(i + 1, values[i]);
        }
        return query.getResultList();
    }

    <T extends Row> Optional<T> first(Class<T> type, String clause, Object... values) {
        return list(type, clause, values).stream().findFirst();
    }

    <T extends Row> T owned(Class<T> type, long id, long user) {
        return first(type, "r.id=?1 and r.userId=?2", id, user).orElseThrow(ApiError::missing);
    }

    void add(Row row) { em.persist(row); }
    void remove(Row row) { em.remove(row); }
    void lock(Row row) {
        try {
            em.refresh(row, LockModeType.PESSIMISTIC_WRITE);
        } catch (EntityNotFoundException ex) {
            throw ApiError.missing();
        }
    }
}
