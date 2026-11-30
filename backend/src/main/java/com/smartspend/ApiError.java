package com.smartspend;

import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

class ApiError extends RuntimeException {
    final HttpStatus status;
    ApiError(HttpStatus status, String message) { super(message); this.status = status; }
    static ApiError missing() { return new ApiError(HttpStatus.NOT_FOUND, "Record not found."); }
    static ApiError invalid(String message) { return new ApiError(HttpStatus.BAD_REQUEST, message); }
    static ApiError conflict(String message) { return new ApiError(HttpStatus.CONFLICT, message); }
}

@RestControllerAdvice
class ApiErrors {
    @ExceptionHandler(ApiError.class)
    ResponseEntity<?> known(ApiError ex) {
        return ResponseEntity.status(ex.status).body(Map.of("message", ex.getMessage()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<?> validation(MethodArgumentNotValidException ex) {
        var error = ex.getBindingResult().getFieldError();
        return known(ApiError.invalid(error == null ? "Check your input." : error.getField() + " " + error.getDefaultMessage()));
    }

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    ResponseEntity<?> malformed() { return known(ApiError.invalid("Check the request format and field values.")); }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ResponseEntity<?> duplicate() { return known(ApiError.conflict("This record already exists or is in use.")); }
}
